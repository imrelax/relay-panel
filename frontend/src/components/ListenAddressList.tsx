import { useState } from 'react';
import { Button, Tooltip, message } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import { useI18n } from '../i18n/context';
import { copyText } from '../utils/clipboard';

const COLLAPSED_COUNT = 3;

function formatEndpoint(host: string, port: number): string {
  const h = host.trim();
  return h.includes(':') && !h.startsWith('[') ? `[${h}]:${port}` : `${h}:${port}`;
}

export default function ListenAddressList({
  hosts,
  port,
  empty,
}: {
  hosts: string[];
  port: number;
  empty: React.ReactNode;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  if (hosts.length === 0) return <>{empty}</>;

  const visible = expanded ? hosts : hosts.slice(0, COLLAPSED_COUNT);
  const hiddenCount = hosts.length - COLLAPSED_COUNT;

  return (
    <div className="rp-listen-list">
      {visible.map((host) => {
        const endpoint = formatEndpoint(host, port);
        const copyLabel = t('copyConnectAddress').replace('{addr}', endpoint);
        return (
          <div className="rp-host-cell rp-listen-line" key={host}>
            <span className="rp-listen-addr" title={endpoint}>{endpoint}</span>
            <Tooltip title={copyLabel}>
              <Button
                type="text"
                size="small"
                className="rp-copy-btn"
                icon={<CopyOutlined />}
                aria-label={copyLabel}
                onClick={async () => {
                  if (await copyText(endpoint)) message.success(`${t('copied')}: ${endpoint}`);
                  else message.error(t('copyFailed'));
                }}
              />
            </Tooltip>
          </div>
        );
      })}
      {hiddenCount > 0 && (
        <Button
          type="link"
          size="small"
          className="rp-listen-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded
            ? t('collapseListenIps')
            : t('expandListenIps').replace('{count}', String(hiddenCount))}
        </Button>
      )}
    </div>
  );
}
