import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Descriptions, Result, Spin, Tag } from 'antd';
import { ArrowLeftOutlined, CloudServerOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import type { ApiEnvelope, NodeDisplayRow, NodeLiveRate, NodeStatus, SharedNodeSummary } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { useI18n } from '../i18n/context';
import { CountryFlag } from '../components/nodes/CountryFlag';
import { DiskList, hasDiskList } from '../components/nodes/NodeResourceBar';
import { memSummary, cpuSummary, systemConnectionsText, wsDownTag } from '../components/nodes/shared';
import { formatBps, formatBytes, formatPercent, formatUptime } from '../utils/format';
import NodeLatency from './NodeLatency';

export default function NodeDetailPage() {
  const { nodeId = '' } = useParams();
  const { isAdmin } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [row, setRow] = useState<NodeDisplayRow | null>(null);
  const [panelProtocol, setPanelProtocol] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const didScrollToLatency = useRef(false);

  const load = useCallback(async () => {
    try {
      if (isAdmin) {
        const res = await api.get<unknown, ApiEnvelope<NodeStatus[]>>('/nodes');
        if (res.code !== 0) throw new Error(res.message);
        setRow((res.data || []).find((item) => item.node_id === nodeId) ?? null);
      } else {
        const res = await api.get<unknown, ApiEnvelope<SharedNodeSummary[]>>('/nodes/shared');
        if (res.code !== 0) throw new Error(res.message);
        setRow((res.data || []).find((item) => item.node_id === nodeId) ?? null);
      }
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, nodeId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!isAdmin) return;
    api.get<unknown, { config_protocol_version?: number }>('/system/version')
      .then((res) => setPanelProtocol(res.config_protocol_version || 0))
      .catch(() => setPanelProtocol(0));
  }, [isAdmin]);

  useEffect(() => {
    if (!loading && row && location.hash === '#latency' && !didScrollToLatency.current) {
      didScrollToLatency.current = true;
      document.getElementById('node-latency')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, location.hash, row]);

  useEffect(() => {
    if (!isAdmin || !nodeId || !row) return;
    let stopped = false;
    const refreshRate = async () => {
      if (document.hidden) return;
      try {
        const res = await api.get<unknown, ApiEnvelope<NodeLiveRate[]>>('/nodes/live-rates');
        if (stopped || res.code !== 0) return;
        const live = res.data?.find((item) => item.group_id === row.group_id && item.node_id === nodeId);
        if (live) setRow((current) => current ? { ...current, upload_bps: live.upload_bps, download_bps: live.download_bps } : current);
      } catch { /* The status report remains available if the live feed is down. */ }
    };
    void refreshRate();
    const timer = window.setInterval(refreshRate, 2000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [isAdmin, nodeId, row?.group_id]);

  const labels = useMemo(() => ({ d: t('uptimeDay'), h: t('uptimeHour'), m: t('uptimeMinute'), s: t('uptimeSecond') }), [t]);
  if (loading) return <div style={{ textAlign: 'center', padding: 56 }}><Spin /></div>;
  if (failed) return <Result status="warning" title={t('loadFailed')} subTitle={t('loadFailedRetry')} extra={<Button onClick={() => void load()}>{t('retry')}</Button>} />;
  if (!row) return <Result status="404" title={t('noNodesReporting')} extra={<Button type="primary" onClick={() => navigate('/nodes')}>{t('nodeStatus')}</Button>} />;

  const ipv4 = row.public_ipv4 ?? row.public_ip;
  const status = row.online ? <><Tag color="green">{t('online')}</Tag>{wsDownTag(row, t)}</> : <Tag>{t('offline')}</Tag>;
  return (
    <div className="rp-node-detail-page">
      <div className="rp-page-header">
        <div>
          <h2 className="rp-page-title"><CloudServerOutlined /> {row.label || row.group_name || t('nodeStatus')}</h2>
          <div className="rp-node-detail-subtitle">{row.group_name || `#${row.group_id}`} · <span className="rp-mono">{row.node_id}</span></div>
        </div>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/nodes')}>{t('nodeStatus')}</Button>
      </div>

      <div className="rp-node-detail-grid">
        <Card title={t('resourceDetails')} className="rp-node-detail-card">
          <Descriptions column={{ xs: 1, sm: 2 }} size="middle">
            <Descriptions.Item label={t('status')}>{status}</Descriptions.Item>
            <Descriptions.Item label={t('nodeVersion')}>{row.node_version || '-'}</Descriptions.Item>
            {ipv4 && <Descriptions.Item label="IPv4"><span className="rp-node-detail-ip"><CountryFlag code={row.ipv4_country_code} />{ipv4}</span></Descriptions.Item>}
            {row.public_ipv6 && <Descriptions.Item label="IPv6"><span className="rp-node-detail-ip"><CountryFlag code={row.ipv6_country_code} />{row.public_ipv6}</span></Descriptions.Item>}
            <Descriptions.Item label={t('connections')}>{row.connections || 0}{isAdmin && systemConnectionsText(row) ? ` (${systemConnectionsText(row)})` : ''}</Descriptions.Item>
            <Descriptions.Item label={`${t('uploadRate')} / ${t('downloadRate')}`}><span className="rp-rate-up">↑ {formatBps(row.upload_bps)}</span> / <span className="rp-rate-down">↓ {formatBps(row.download_bps)}</span></Descriptions.Item>
            <Descriptions.Item label={`${t('totalUpload')} / ${t('totalDownload')}`}><span className="rp-rate-up">↑ {formatBytes(row.boot_upload_bytes)}</span> / <span className="rp-rate-down">↓ {formatBytes(row.boot_download_bytes)}</span></Descriptions.Item>
            <Descriptions.Item label={t('systemUptime')}>{formatUptime(row.uptime, labels)}</Descriptions.Item>
            <Descriptions.Item label={t('lastSeen')}>{row.last_seen || '-'}</Descriptions.Item>
          </Descriptions>
        </Card>

        <Card title={t('nodeMetricsHistory')} className="rp-node-detail-card">
          <Descriptions column={1} size="middle">
            <Descriptions.Item label="CPU">{formatPercent(row.cpu)}{(row.cpu_model || row.cpu_cores) ? ` · ${cpuSummary(row, t('cpuCores'))}` : ''}</Descriptions.Item>
            <Descriptions.Item label={t('mem')}>{formatPercent(row.mem)}{memSummary(row) && ` · ${memSummary(row)}`}</Descriptions.Item>
            <Descriptions.Item label={t('disk')}>
              {hasDiskList(row.disks) ? <DiskList disks={row.disks} /> : row.disk_usage_percent == null && row.disk_used == null ? '-' : `${formatPercent(row.disk_usage_percent)} (${formatBytes(row.disk_used)} / ${formatBytes(row.disk_total)})`}
            </Descriptions.Item>
            {isAdmin && <>
              <Descriptions.Item label={t('configProtocolVersion')}>{row.config_protocol_version == null ? '-' : <Tag color={panelProtocol > 0 && row.config_protocol_version !== panelProtocol ? 'red' : 'green'}>v{row.config_protocol_version}</Tag>}</Descriptions.Item>
              <Descriptions.Item label={t('networkInterface')}>{row.network_interface || '-'}</Descriptions.Item>
              <Descriptions.Item label={t('diskMount')}>{row.disk_mount || '-'}</Descriptions.Item>
            </>}
          </Descriptions>
        </Card>
      </div>

      {isAdmin && (
        <Card id="node-latency" title={t('latencyTitle')} className="rp-node-detail-latency">
          <NodeLatency embedded />
        </Card>
      )}
    </div>
  );
}
