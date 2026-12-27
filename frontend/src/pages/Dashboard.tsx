import { Card, Tag, Typography, Alert, Modal, Button, Space, Tooltip } from 'antd';
import {
  ClusterOutlined, ApiOutlined, DashboardOutlined, ReloadOutlined,
  CloudServerOutlined, LinkOutlined,
  ArrowUpOutlined, ArrowDownOutlined, GithubOutlined,
} from '@ant-design/icons';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import type { ApiEnvelope, ForwardRule, DeviceGroup, NodeStatus, TrafficHistoryResponse } from '../api/types';
import { useI18n } from '../i18n/context';
import TrafficChart from '../components/TrafficChart';
import NodeMetricsChart from '../components/NodeMetricsChart';
import { CountryFlag } from '../components/nodes/CountryFlag';
import { formatBps, formatBytes, formatPercent, formatUptime } from '../utils/format';
import { localDayKey, parseUtcBucket } from '../utils/trafficBuckets';
import { PanelUpdateButton } from '../components/PanelUpdateButton';

const { Text } = Typography;

interface VersionInfo {
  current_version: string;
  latest_version: string;
  has_update: boolean;
  is_outdated: boolean;
  release_url: string;
  release_notes: string;
  published_at: string;
  /** True if the GitHub release check itself failed (network / parse / non-2xx).
   *  In this case latest_version is unreliable; surface a "check failed" hint
   *  instead of letting the user think they are up to date. */
  check_failed: boolean;
  /** Short human-readable error from the last failed check. Empty on success. */
  error_message: string;
}

const IGNORED_KEY = 'relaypanel_ignored_version';
// The "Update Now" button points here. README.md (English default) /
// README.zh-CN.md are the user-facing entry docs with the one-line install and
// a dedicated updating section, so they make a better landing page than the
// (more ops-focused) docs/DEPLOYMENT.md.
const DEPLOY_DOC_URL_EN = 'https://github.com/MoeShinX/relay-panel/blob/main/README.md#updating';
const DEPLOY_DOC_URL_ZH = 'https://github.com/MoeShinX/relay-panel/blob/main/README.zh-CN.md#更新升级';

export default function Dashboard() {
  const { t, lang } = useI18n();
  const deployDocUrl = lang === 'zh-CN' ? DEPLOY_DOC_URL_ZH : DEPLOY_DOC_URL_EN;
  const navigate = useNavigate();
  const [stats, setStats] = useState({ rules: 0, groups: 0 });
  const [todayTraffic, setTodayTraffic] = useState({ upload: 0, download: 0 });
  // v1.2.0: kept whole (not just the count) for the traffic chart's drill-down.
  const [ruleList, setRuleList] = useState<ForwardRule[]>([]);
  const [nodes, setNodes] = useState<NodeStatus[]>([]);
  // v1.3.3: when the last successful /nodes read happened, and whether the most
  // recent one failed. The summary line must keep showing the older figures and
  // THEIR time — never stamp old data with a fresh "just updated".
  const [nodesUpdatedAt, setNodesUpdatedAt] = useState<Date | null>(null);
  const [nodesStale, setNodesStale] = useState(false);
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [showChangelog, setShowChangelog] = useState(false);
  const [versionRefreshing, setVersionRefreshing] = useState(false);
  // See load(): a failed read must not be counted as zero.
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async () => {
    try {
      const [rules, groups] = await Promise.all([
        api.get<unknown, ApiEnvelope<ForwardRule[]>>('/rules'),
        api.get<unknown, ApiEnvelope<DeviceGroup[]>>('/groups'),
      ]);
      // These reads report a database failure as `code: 500` with `data: null`
      // inside a 200 response. Counting a null payload would put "0 rules,
      // 0 groups" on the dashboard — the most alarming possible way
      // to render an outage, and wrong. Keep the last known numbers and say
      // that the refresh failed instead.
      if (rules.code !== 0 || groups.code !== 0) {
        setLoadFailed(true);
      } else {
        setLoadFailed(false);
        setStats({
          rules: rules.data?.length || 0,
          groups: groups.data?.length || 0,
        });
        setRuleList(rules.data || []);
      }
    } catch {
      setLoadFailed(true);
    }

    try {
      const nodeStatus = await api.get<unknown, ApiEnvelope<NodeStatus[]>>('/nodes');
      // v1.3.3: a failed read must not look like a fresh one. `code !== 0` is
      // the backend's way of reporting a DB failure inside a 200, so it counts
      // as a failure too: keep the previous rows and their timestamp.
      if (nodeStatus.code !== 0 || !Array.isArray(nodeStatus.data)) {
        setNodesStale(true);
        return;
      }
      setNodes(nodeStatus.data);
      setNodesUpdatedAt(new Date());
      setNodesStale(false);
    } catch {
      setNodesStale(true);
    }

    try {
      const traffic = await api.get<unknown, ApiEnvelope<TrafficHistoryResponse>>('/stats/traffic?range=1d');
      if (traffic.code === 0 && traffic.data) {
        const today = localDayKey(new Date());
        const buckets = traffic.data.buckets.filter((bucket) => localDayKey(parseUtcBucket(bucket.bucket)) === today);
        setTodayTraffic({
          upload: buckets.reduce((sum, bucket) => sum + (Number.isFinite(bucket.real_upload) ? bucket.real_upload : 0), 0),
          download: buckets.reduce((sum, bucket) => sum + (Number.isFinite(bucket.real_download) ? bucket.real_download : 0), 0),
        });
      }
    } catch {
      // Keep the last successful daily totals if history is temporarily unavailable.
    }
  };

  const checkVersion = async (forceRefresh = false) => {
    if (forceRefresh) setVersionRefreshing(true);
    try {
      // ?refresh=true bypasses the 30-minute server-side cache so the manual
      // "check update" button always queries GitHub live. Backend accepts
      // true/false/1/0; frontend standardizes on "true".
      const url = forceRefresh ? '/system/version?refresh=true' : '/system/version';
      const res = await api.get<unknown, VersionInfo>(url);
      setVersionInfo(res);
    } catch (err: unknown) {
      // axios errors expose the response on err.response (AxiosError); other
      // throws just have a message. Read whatever is available and surface it
      // so the user can diagnose (was hardcoded "Network error" which always
      // showed even when the panel reached GitHub but a different layer
      // failed).
      const e = err as {
        response?: { data?: { error_message?: string; message?: string } };
        message?: string;
      };
      const serverMsg =
        e?.response?.data?.error_message ||
        e?.response?.data?.message ||
        e?.message;
      setVersionInfo({
        current_version: versionInfo?.current_version || '',
        latest_version: versionInfo?.latest_version || '',
        has_update: false,
        is_outdated: false,
        release_url: '',
        release_notes: '',
        published_at: '',
        check_failed: true,
        error_message: serverMsg || 'Unknown error',
      });
    } finally {
      if (forceRefresh) setVersionRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    checkVersion();
    const ti = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    const tv = setInterval(() => {
      if (!document.hidden) void checkVersion();
    }, 1800000); // 30 min
    const onVis = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(ti);
      clearInterval(tv);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chartRules = useMemo(
    () => ruleList.map((r) => ({ id: r.id, name: r.name })),
    [ruleList],
  );
  const fmtVer = (v?: string) => (!v ? '' : v.startsWith('v') ? v : `v${v}`);

  const detailNodes = useMemo(() => nodes.filter((node) => node.node_id), [nodes]);
  // v1.3.3: the fleet's online/offline count for the summary above the KPI
  // cards. Placeholder rows (a group with no node reporting) carry no node_id
  // and are not machines; counting them would say "1 offline" forever on a
  // freshly created group.
  const fleet = useMemo(() => {
    const real = nodes.filter((n) => n.node_id);
    const online = real.filter((n) => n.online).length;
    return { online, total: real.length, offline: real.length - online };
  }, [nodes]);
  const nodeTotals = useMemo(() => {
    const real = nodes.filter((n) => n.node_id);
    const online = real.filter((n) => n.online);
    const sum = (rows: NodeStatus[], field: keyof NodeStatus) => rows.reduce((total, row) => {
      const value = row[field];
      return total + (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);
    }, 0);
    return {
      connections: sum(online, 'connections'),
      uploadBps: sum(online, 'upload_bps'),
      downloadBps: sum(online, 'download_bps'),
      uploadBytes: sum(real, 'boot_upload_bytes'),
      downloadBytes: sum(real, 'boot_download_bytes'),
    };
  }, [nodes]);
  const pausedRules = useMemo(() => ruleList.filter((rule) => rule.paused).length, [ruleList]);
  // The summary's clock: HH:MM in the operator's own timezone, because the page
  // is read next to a wall clock, not to a UTC log.
  const updatedLabel = useMemo(() => {
    if (!nodesUpdatedAt) return '';
    return `${String(nodesUpdatedAt.getHours()).padStart(2, '0')}:${String(nodesUpdatedAt.getMinutes()).padStart(2, '0')}`;
  }, [nodesUpdatedAt]);
  // v1.2.12: enabled / total rules per inbound group. Every node of a group
  // runs that group's rules, so this is also each machine's count when a
  // machine has its own group — and how a new machine is checked against the
  // old ones.
  const rulesByGroup = useMemo(() => {
    const m = new Map<number, { enabled: number; total: number }>();
    for (const r of ruleList) {
      const c = m.get(r.device_group_in) ?? { enabled: 0, total: 0 };
      c.total += 1;
      if (!r.paused) c.enabled += 1;
      m.set(r.device_group_in, c);
    }
    return m;
  }, [ruleList]);

  // Version banner logic
  const ignoredVersion = localStorage.getItem(IGNORED_KEY);
  const showUpdateBanner = versionInfo?.has_update
    && versionInfo.latest_version !== ignoredVersion;

  const handleIgnore = () => {
    if (versionInfo) {
      localStorage.setItem(IGNORED_KEY, versionInfo.latest_version);
      setVersionInfo({ ...versionInfo, has_update: false });
    }
  };

  const bannerMsg = versionInfo?.is_outdated
    ? t('versionOutdated').replace('{version}', versionInfo.latest_version)
    : t('newVersionFound').replace('{version}', versionInfo?.latest_version || '');
  const dashboardKpis = [
    { key: 'rules', tone: 'blue', label: t('forwardRules'), value: stats.rules.toLocaleString(), note: t('dashboardEnabledRulesHint').replace('{enabled}', String(stats.rules - pausedRules)), icon: <ApiOutlined /> },
    { key: 'groups', tone: 'cyan', label: t('deviceGroups'), value: stats.groups.toLocaleString(), note: t('dashboardGroupCountHint'), icon: <ClusterOutlined /> },
    { key: 'nodes', tone: 'teal', label: t('dashboardOnlineNodes'), value: `${fleet.online}/${fleet.total}`, note: t('autoRefresh10s'), icon: <CloudServerOutlined /> },
    { key: 'connections', tone: 'cyan', label: t('connections'), value: nodeTotals.connections.toLocaleString(), note: t('dashboardRelayConnectionsHint'), icon: <LinkOutlined /> },
    { key: 'upload-rate', tone: 'blue', label: t('dashboardUploadRate'), value: formatBps(nodeTotals.uploadBps), note: t('dashboardLiveRateHint'), icon: <ArrowUpOutlined /> },
    { key: 'download-rate', tone: 'cyan', label: t('dashboardDownloadRate'), value: formatBps(nodeTotals.downloadBps), note: t('dashboardLiveRateHint'), icon: <ArrowDownOutlined /> },
    { key: 'upload-total', tone: 'cyan', label: t('dashboardUploadTotal'), value: formatBytes(nodeTotals.uploadBytes), note: t('dashboardBootTrafficHint'), icon: <ArrowUpOutlined /> },
    { key: 'download-total', tone: 'teal', label: t('dashboardDownloadTotal'), value: formatBytes(nodeTotals.downloadBytes), note: t('dashboardBootTrafficHint'), icon: <ArrowDownOutlined /> },
    { key: 'today-upload', tone: 'green', label: t('dashboardTodayUpload'), value: formatBytes(todayTraffic.upload), note: t('dashboardTodayTrafficHint'), icon: <ArrowUpOutlined /> },
    { key: 'today-download', tone: 'blue', label: t('dashboardTodayDownload'), value: formatBytes(todayTraffic.download), note: t('dashboardTodayTrafficHint'), icon: <ArrowDownOutlined /> },
  ];

  return (
    <div className="rp-dashboard">
      {loadFailed && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          title={t('loadFailed')}
          description={t('loadFailedRetry')}
        />
      )}
      <div className="rp-page-header">
        <h2 className="rp-page-title">
          <DashboardOutlined /> {t('dashboard')}
        </h2>
      </div>
      <div className="rp-dashboard-kpis">
        {dashboardKpis.map((item) => (
          <Card className="rp-kpi-card rp-dashboard-kpi" key={item.key}>
            <div className="rp-dashboard-kpi-inner">
              <div className="rp-dashboard-kpi-copy">
                <div className="rp-dashboard-kpi-label">{item.label}</div>
                <div className="rp-dashboard-kpi-value" title={item.value}>{item.value}</div>
                <div className="rp-dashboard-kpi-note" title={item.key === 'nodes' && updatedLabel ? `${item.note} · ${updatedLabel}` : item.note}>
                  {item.key === 'nodes' && updatedLabel ? (
                    <>{t('autoRefresh10s')} · {(nodesStale ? t('nodeStatusSummaryStale') : t('nodeStatusSummaryUpdated')).replace('{time}', updatedLabel)}{fleet.offline > 0 && <> · <button type="button" onClick={() => navigate('/nodes?status=offline')}>{t('nodeStatusSummaryOffline').replace('{n}', String(fleet.offline))}</button></>}</>
                  ) : item.note}
                </div>
              </div>
              <span className={`rp-icon-tile rp-dashboard-kpi-icon is-${item.tone}`}>{item.icon}</span>
            </div>
          </Card>
        ))}
      </div>

      {/* v1.2.0: fleet-wide traffic trend, with per-rule drill-down. */}
      <TrafficChart rules={chartRules} />

      <Card className="rp-dashboard-status-card rp-dashboard-node-board" title={t('nodeStatus')} extra={<Text type="secondary" style={{ fontSize: 12 }}>{t('autoRefresh10s')}</Text>}>
        {detailNodes.length === 0 ? (
          <div className="rp-dashboard-rank-empty">{t('noNodesReporting')}</div>
        ) : (
          <div className="rp-dashboard-node-list">
            {detailNodes.map((node) => {
              const ruleCount = rulesByGroup.get(node.group_id) ?? { enabled: 0, total: 0 };
              const nodeName = node.label || node.group_name || `#${node.group_id}`;
              const nodeKey = `${node.group_id}:${node.node_id}`;
              const flowTotal = (node.boot_upload_bytes || 0) + (node.boot_download_bytes || 0);
              const memoryDetail = node.mem_used != null && node.mem_total ? `${formatBytes(node.mem_used)} / ${formatBytes(node.mem_total)}` : '';
              const uptime = formatUptime(node.uptime, { d: t('uptimeDay'), h: t('uptimeHour'), m: t('uptimeMinute'), s: t('uptimeSecond') });
              const ipv4 = node.public_ipv4 ?? node.public_ip;
              const resources = [
                { key: 'cpu', label: 'CPU', value: node.cpu, detail: node.cpu_model || (node.cpu_cores ? `${node.cpu_cores} ${t('cpuCores')}` : ''), tone: 'blue' },
                { key: 'memory', label: t('mem'), value: node.mem, detail: memoryDetail, tone: 'cyan' },
                { key: 'disk', label: t('disk'), value: node.disk_usage_percent, detail: node.disk_used != null && node.disk_total ? `${formatBytes(node.disk_used)} / ${formatBytes(node.disk_total)}` : '', tone: 'orange' },
              ];
              return (
                <div className="rp-dashboard-node-row" key={nodeKey}>
                  <div className="rp-dashboard-node-heading">
                    <span className={`rp-dashboard-node-state ${node.online ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
                    <Link className="rp-dashboard-node-name" title={nodeName} to={`/nodes/${encodeURIComponent(node.node_id!)}`}>{nodeName}</Link>
                    <span className={`rp-dashboard-node-status ${node.online ? 'is-online' : 'is-offline'}`}>{node.online ? t('online') : t('offline')}</span>
                  </div>
                  <div className="rp-dashboard-node-identity">
                    {node.node_version && <span className="rp-dashboard-node-meta-pill">v{node.node_version}</span>}
                    {uptime && <span className="rp-dashboard-node-meta-pill">{t('systemUptime')} {uptime}</span>}
                  </div>
                  {(ipv4 || node.public_ipv6) && <div className="rp-dashboard-node-network">
                    {ipv4 && <div><CountryFlag code={node.ipv4_country_code} /><span className="rp-mono">{ipv4}</span></div>}
                    {node.public_ipv6 && <div><CountryFlag code={node.ipv6_country_code} /><span className="rp-mono">{node.public_ipv6}</span></div>}
                  </div>}
                  <div className="rp-dashboard-node-divider" />
                  <div className="rp-dashboard-node-resources">
                    {resources.map((resource) => (
                      <div className={`rp-dashboard-node-resource is-${resource.tone}`} key={resource.key}>
                        <div className="rp-dashboard-node-resource-title"><span>{resource.label}</span><strong>{resource.value == null ? resource.detail || '-' : formatPercent(resource.value)}</strong></div>
                        {resource.value != null && <div className="rp-dashboard-node-resource-detail">{resource.detail || '\u00a0'}</div>}
                        {resource.value != null && <div className="rp-dashboard-node-resource-track"><i style={{ width: `${Math.min(100, Math.max(0, resource.value))}%` }} /></div>}
                      </div>
                    ))}
                  </div>
                  <div className="rp-dashboard-node-traffic">
                    <div className="rp-dashboard-node-traffic-head"><strong>{t('groupTraffic')}</strong><span>{formatBytes(flowTotal)}</span></div>
                    <div className="rp-dashboard-node-traffic-grid">
                      <div className="is-up"><small><ArrowUpOutlined /> {t('dashboardUploadRate')}</small><strong>{formatBps(node.upload_bps)}</strong><span>{formatBytes(node.boot_upload_bytes)}</span></div>
                      <div className="is-down"><small><ArrowDownOutlined /> {t('dashboardDownloadRate')}</small><strong>{formatBps(node.download_bps)}</strong><span>{formatBytes(node.boot_download_bytes)}</span></div>
                    </div>
                  </div>
                  <div className="rp-dashboard-node-footer">
                    <span>{t('groupRules')} <strong>{ruleCount.enabled}/{ruleCount.total}</strong></span>
                    <span>{t('connections')} <strong>{node.online ? node.connections || 0 : 0}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* v1.2.4: node CPU / memory / connections, directly below the traffic
          chart — the two answer "how much" and "was the box coping", which is
          the order you ask them in. Admin-only endpoint, and this page is
          already admin-only. */}
      <NodeMetricsChart />

      <div className="rp-dashboard-footer">
        <a className="rp-dashboard-repository" href="https://github.com/MoeShinX/relay-panel" target="_blank" rel="noopener noreferrer">
          <GithubOutlined />
          <span>GitHub</span>
          <span className="rp-dashboard-repository-path">MoeShinX/relay-panel</span>
        </a>
        {versionInfo && <span className="rp-dashboard-footer-divider" aria-hidden="true" />}
        {versionInfo && (
          <Space className="rp-dashboard-version-actions" size={8} wrap>
            <span className="rp-dashboard-current-version rp-mono">{fmtVer(versionInfo.current_version)}</span>
            {versionInfo.check_failed && <Tooltip title={versionInfo.error_message || t('versionCheckFailed')}><Tag color="red" style={{ marginInlineEnd: 0 }}>{t('updateCheckFailed')}</Tag></Tooltip>}
            {!versionInfo.check_failed && !showUpdateBanner && !versionInfo.has_update && <Tag color="green" style={{ marginInlineEnd: 0 }}><span className="rp-status-dot is-online" />{t('upToDate')}</Tag>}
            {showUpdateBanner && <Tag color={versionInfo.is_outdated ? 'red' : 'gold'} style={{ marginInlineEnd: 0 }}>{bannerMsg}</Tag>}
            <Tooltip title={t('checkUpdate')}>
              <Button className="rp-dashboard-version-button" size="small" icon={<ReloadOutlined />} loading={versionRefreshing} onClick={() => checkVersion(true)}>{t('checkUpdate')}</Button>
            </Tooltip>
            {showUpdateBanner && <>
              <Button className="rp-dashboard-version-button" size="small" onClick={handleIgnore}>{t('ignoreVersion')}</Button>
              <Button className="rp-dashboard-version-button" size="small" onClick={() => setShowChangelog(true)}>{t('viewChangelog')}</Button>
              <PanelUpdateButton currentVersion={versionInfo.current_version} targetVersion={versionInfo.latest_version} manualUrl={deployDocUrl} />
            </>}
          </Space>
        )}
      </div>

      <Modal
        title={t('changelogTitle') + ' — ' + (versionInfo?.latest_version || '')}
        open={showChangelog}
        onCancel={() => setShowChangelog(false)}
        footer={[
          <Button key="github" href={versionInfo?.release_url} target="_blank" rel="noopener noreferrer">{t('openReleasePage')}</Button>,
          <Button key="close" type="primary" onClick={() => setShowChangelog(false)}>{t('cancel')}</Button>,
        ]}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('currentVersion')}: {fmtVer(versionInfo?.current_version)} · {versionInfo?.published_at}
        </Text>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginTop: 12 }}>
          {versionInfo?.release_notes || 'No release notes.'}
        </pre>
      </Modal>
    </div>
  );
}
