import { Form, Input, Button, Card, message, Typography, Segmented, Alert } from 'antd';
import { UserOutlined, LockOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import api from '../api/client';
import type { ApiEnvelope, LoginResponse, RegistrationStatus } from '../api/types';
import { useI18n } from '../i18n/context';
import { useAuth } from '../auth/useAuth';
import { useSite } from '../hooks/useSite';
import RelayLogo from '../components/RelayLogo';

const { Title, Text } = Typography;

export default function Login() {
  const navigate = useNavigate();
  const { t, lang, setLang } = useI18n();
  const { login } = useAuth();
  const site = useSite();
  // v0.4.10 PR3: whether to show the "create account" link. null = still
  // loading (don't flash the link then remove it); a network failure leaves
  // it hidden rather than guessing.
  const [regEnabled, setRegEnabled] = useState<boolean | null>(null);
  // v0.4.22: whether to show the "change default password" security banner.
  // Driven by the server's must_change_password flag on the admin account.
  const [showPwdWarning, setShowPwdWarning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get<unknown, ApiEnvelope<RegistrationStatus>>('/auth/registration-status')
      .then((res) => {
        setRegEnabled(res.data?.enabled === true);
        setShowPwdWarning(res.data?.default_password_change_required === true);
      })
      .catch(() => setRegEnabled(false));
  }, []);

  const onFinish = async (values: { username: string; password: string }) => {
    setSubmitting(true);
    try {
      const res = await api.post<unknown, ApiEnvelope<LoginResponse>>('/auth/login', values);
      if (res.code !== 0 || !res.data) {
        message.error(res.message || t('loginFailedMsg'));
        return;
      }
      // v0.4.10: login() persists the token then fetches /user/me so the role
      // comes from the server (not the login response, which could diverge).
      await login(res.data.token);
      message.success(t('loginSuccess'));
      // Both roles land on / — RoleHome renders Dashboard (admin) or
      // redirects regular users to /account (the regular dashboard was removed).
      navigate('/');
    } catch {
      message.error(t('loginFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rp-auth-shell">
      <div className="rp-auth-preferences">
        <Segmented
          size="small"
          value={lang}
          onChange={(v) => setLang(v as 'zh-CN' | 'en-US')}
          options={[
            { value: 'zh-CN', label: t('langZhCN') },
            { value: 'en-US', label: t('langEnUS') },
          ]}
        />
      </div>
      <main className="rp-auth-layout">
        <section className="rp-auth-brand" aria-label={site.site_name || t('brand')}>
          <div className="rp-auth-brand-inner">
            <div className="rp-auth-brand-copy">
              <span className="rp-auth-eyebrow"><i />{t('authEyebrow')}</span>
              <Title level={1}>{site.site_name || t('brand')}</Title>
              <Text>{t('authDescription')}</Text>
            </div>
            <div className="rp-auth-topology" aria-hidden="true">
              <div className="rp-auth-topology-glow" />
              <div className="rp-auth-topology-line"><i /><i /></div>
              <div className="rp-auth-node rp-auth-node-entry">
                <span className="rp-auth-node-icon"><UserOutlined /></span>
                <strong>{t('authEntry')}</strong><small>CLIENT</small>
              </div>
              <div className="rp-auth-node rp-auth-node-relay">
                <span className="rp-auth-node-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M4 7h13m0 0-3-3m3 3-3 3M20 17H7m0 0 3 3m-3-3 3-3" /></svg></span>
                <strong>{t('authRelay')}</strong><small>TCP · UDP</small>
              </div>
              <div className="rp-auth-node rp-auth-node-exit">
                <span className="rp-auth-node-icon"><LockOutlined /></span>
                <strong>{t('authExit')}</strong><small>DESTINATION</small>
              </div>
              <div className="rp-auth-topology-caption"><span />{t('authTopologyStatus')}</div>
            </div>
            <div className="rp-auth-brand-meta"><span>RELAYPANEL</span><span>TCP / UDP · MULTI-HOP</span></div>
          </div>
        </section>

        <section className="rp-auth-workspace">
          <div className="rp-auth-workspace-inner">
            <Card className="rp-auth-card">
              <div className="rp-auth-card-heading">
                <div className="rp-auth-card-title">
                  <span className="rp-auth-card-mark" aria-hidden="true">
                    <RelayLogo size={42} />
                  </span>
                  <div className="rp-auth-card-copy">
                    <Title level={3}>{t('login')}</Title>
                    <Text>{t('authFormDescription')}</Text>
                  </div>
                </div>
              </div>
              <div className="rp-auth-form">
              <div className="rp-auth-mobile-brand">
                <div className="rp-auth-logo">
                  <RelayLogo size={42} />
                </div>
                <div><strong>{site.site_name || t('brand')}</strong><span>{site.subtitle || t('subtitle')}</span></div>
              </div>

        {/* v0.3.6 / v0.4.22: first-login security reminder. Only shown when
            the admin account still has must_change_password set (driven by
            the /auth/registration-status response). */}
        {showPwdWarning && (
            <Alert
            icon={<InfoCircleOutlined />}
            type="warning"
            showIcon
            className="rp-auth-warning"
            title={t('changeDefaultPasswordWarning')}
          />
        )}

          <Form onFinish={onFinish} size="large" layout="vertical" className="rp-auth-form-fields">
          <Form.Item name="username" label={t('username')} rules={[{ required: true, message: t('usernameRequired') }]}>
            <Input
              prefix={<UserOutlined />}
              aria-label={t('username')}
              placeholder={t('username')}
              autoComplete="username"
              spellCheck={false}
            />
          </Form.Item>
          <Form.Item name="password" label={t('password')} rules={[{ required: true, message: t('passwordRequired') }]}>
            <Input.Password
              prefix={<LockOutlined />}
              aria-label={t('password')}
              placeholder={t('password')}
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item className="rp-auth-submit-item">
            <Button type="primary" htmlType="submit" block loading={submitting}>{t('login')}</Button>
          </Form.Item>
        </Form>
        {regEnabled && (
          <div className="rp-auth-register">
            <Button type="link" size="small" onClick={() => navigate('/register')}>
              {t('createAccount')}
            </Button>
          </div>
        )}
        <div className="rp-auth-source">
          <a
            href="https://github.com/MoeShinX/relay-panel"
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 12, color: 'var(--rp-text-tertiary)' }}
          >
            {t('sourceCode')}
          </a>
        </div>
              </div>
      </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
