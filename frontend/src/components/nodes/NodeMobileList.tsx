
import { Typography, Button, Tag, Tooltip } from 'antd';
import { CloudDownloadOutlined, CheckCircleOutlined, CloudServerOutlined } from '@ant-design/icons';
import type { Tfn } from './types';
import type { NodeDisplayRow } from '../../api/types';
import { NodeResourceBar, DiskList, hasDiskList } from './NodeResourceBar';
import { NetworkCell, cpuTooltip, memTooltip, statusTag } from './shared';
import { formatBps, formatBytes, formatUptime } from '../../utils/format';
import { versionRelation, versionTagColor } from '../../utils/version';
import { resolveNodeUpgrade, type NodeUpgradeState } from './upgrade';
import { NodeLabelCell } from './NodeLabelCell';

const { Text } = Typography;

interface Props {
  rows: NodeDisplayRow[];
  panelProtocol: number;
  /** v1.2: the latest NODE release (bare, e.g. "1.1.0"). Nodes compare their
   *  own version against this — NOT the panel version. Empty when unknown. */
  latestNodeVersion?: string;
  /** v1.2: the node-version lookup failed; show a neutral state. */
  nodeVersionCheckFailed?: boolean;
  t: Tfn;
  openDetail: (row: NodeDisplayRow) => void;
  /** v1.0.10/v1.2: admin-only per-node upgrade trigger. When set, each card
   *  shows the node version + an upgrade affordance mirroring the desktop
   *  ladder (PR4), compared against the latest NODE release (PR5). */
  /** Admin view: show each node's version and upgrade state. */
  showUpgrade?: boolean;
  /** v1.2.21: admin-only. Opens the node's latency page (see NetworkCell). */
  onOpenLatency?: (row: NodeDisplayRow) => void;
  onDelete?: (row: NodeDisplayRow) => void;
}

/** Mobile-friendly compact list — one card per node. No wide table, no
 *  horizontal scroll. Shows: status + version + upgrade + network + speed +
 *  resource bars + uptime + a details button. */
export function NodeMobileList({ rows, panelProtocol, latestNodeVersion = '', nodeVersionCheckFailed = false, t, openDetail, showUpgrade, onOpenLatency, onDelete }: Props) {
  const labels = { d: t('uptimeDay'), h: t('uptimeHour'), m: t('uptimeMinute'), s: t('uptimeSecond') };

  return (
    <div className="rp-node-card-grid">
      {rows.map((r) => {
        const isPlaceholder = !r.node_id;
        // v1.2 (PR4+PR5): the upgrade affordance mirrors the desktop ladder
        // (PR4) and compares against the latest NODE release (PR5), via the
        // shared resolveNodeUpgrade helper.
        const { state: upgradeState } = showUpgrade
          ? resolveNodeUpgrade(r, latestNodeVersion, panelProtocol, nodeVersionCheckFailed)
          : { state: 'none' as NodeUpgradeState };
        return (
          <div
            key={`${r.group_id}:${r.node_id || 'none'}`}
            // v1.2.5: offline cards are greyed, same signal as the desktop
            // table's offline rows — every figure on the card is the node's
            // last report rather than a live reading.
            className={`rp-node-card${r.online ? '' : ' rp-node-offline-card'}`}
            role={isPlaceholder ? undefined : 'link'}
            tabIndex={isPlaceholder ? undefined : 0}
            aria-label={!isPlaceholder ? `${r.label || r.group_name || `#${r.group_id}`} · ${t('resourceDetails')}` : undefined}
            onClick={() => { if (!isPlaceholder) openDetail(r); }}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (!isPlaceholder && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                openDetail(r);
              }
            }}
          >
            {/* The machine's name has a line of its own: squeezed in beside the
                status and version tags it shrank to a bare "…". */}
            <div className="rp-node-card-heading">
              <div className="rp-node-card-title">
                <span className={`rp-node-card-dot ${r.online ? 'is-online' : 'is-offline'}`} />
                {!isPlaceholder && r.label ? (
                  <NodeLabelCell row={r} t={t} wide />
                ) : <Typography.Text strong>{r.group_name || `#${r.group_id}`}</Typography.Text>}
                {statusTag(r, t, panelProtocol)}
              </div>
              {showUpgrade ? <span className="rp-node-card-actions">
                {/* node version tag (only when the admin upgrade view is on).
                    When the node-version check failed, render the bare version
                    with no behind-arrow (we can't vouch for any colouring). */}
                {showUpgrade && r.node_version ? (
                  <Tag color={nodeVersionCheckFailed ? undefined : versionTagColor(versionRelation(r.node_version, latestNodeVersion))} className="rp-mono">
                    {`v${r.node_version}`}
                  </Tag>
                ) : null}
                {/* upgrade affordance — same ladder as desktop */}
                {showUpgrade ? (
                  <MobileUpgradeAffordance
                    state={upgradeState}
                    latestNodeVersion={latestNodeVersion}
                    t={t}
                  />
                ) : null}
              </span> : null}
              {onDelete && !r.online && !isPlaceholder && <Button size="small" danger onClick={(event) => { event.stopPropagation(); onDelete(r); }}>{t('delete')}</Button>}
            </div>
            <div className="rp-node-card-identity">
              <span className="rp-node-card-uptime">{t('systemUptime')} {formatUptime(r.uptime, labels)}</span>
            </div>
            <div className="rp-node-card-network" onClick={(event) => event.stopPropagation()}><NetworkCell row={r} t={t} onOpenLatency={onOpenLatency ? () => onOpenLatency(r) : undefined} /></div>
            {/* The rate/uptime line used a hardcoded #888 (3.5:1 on white,
                under AA) and could not be greyed further on an offline card.
                Both now come from the theme. */}
            <div className="rp-node-card-resources">
              <div>
                <Text type="secondary" style={{ fontSize: 11 }}>CPU</Text>
                <NodeResourceBar value={r.cpu} tooltip={cpuTooltip(r, t)} />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 11 }}>{t('mem')}</Text>
                <NodeResourceBar value={r.mem} tooltip={memTooltip(r, t)} />
              </div>
              <div>
                <Text type="secondary" style={{ fontSize: 11 }}>{t('disk')}</Text>
                <NodeResourceBar
                  value={r.disk_usage_percent}
                  tooltip={hasDiskList(r.disks) ? <DiskList disks={r.disks} /> : `${t('disk')}: ${r.disk_usage_percent ?? '-'}%`}
                />
              </div>
            </div>
            <div className="rp-node-card-traffic">
              <div className="rp-node-card-traffic-head"><span>{t('groupTraffic')}</span><strong>{formatBytes((r.boot_upload_bytes || 0) + (r.boot_download_bytes || 0))}</strong></div>
              <div className="rp-node-card-traffic-grid">
                <div><small>↑ {t('dashboardUploadRate')}</small><strong>{formatBps(r.upload_bps)}</strong><span>{formatBytes(r.boot_upload_bytes)}</span></div>
                <div><small>↓ {t('dashboardDownloadRate')}</small><strong>{formatBps(r.download_bps)}</strong><span>{formatBytes(r.boot_download_bytes)}</span></div>
              </div>
              <div className="rp-node-card-connections"><span>{t('connections')}</span><strong>{r.online ? r.connections || 0 : 0}</strong></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The mobile upgrade state for one node — mirrors the desktop upgrade
 *  column's icon/tooltip ladder (read-only: upgrading is done from the group
 *  and page buttons). */
function MobileUpgradeAffordance({
  state,
  latestNodeVersion,
  t,
}: {
  state: NodeUpgradeState;
  latestNodeVersion: string;
  t: Tfn;
}) {
  // 32×32 minimum tap target (WCAG / mobile guidance).
  const tapStyle: React.CSSProperties = { minWidth: 32, minHeight: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0 };
  switch (state) {
    case 'none':
    case 'checkFailed':
      // checkFailed → neutral "-" (a failed lookup must not show a green check
      // or an upgrade button). Use the dedicated message when available.
      return (
        <Tooltip title={state === 'checkFailed' ? t('nodeVersionCheckFailed') : undefined}>
          <Typography.Text type="secondary" aria-label={t('nodeUpgrade')}>-</Typography.Text>
        </Tooltip>
      );
    case 'unknown':
      return <Typography.Text type="secondary" aria-label={t('nodeUpgrade')}>-</Typography.Text>;
    case 'latest':
      return (
        <Tooltip title={t('nodeUpgradeLatest')}>
          <span style={tapStyle} aria-label={t('nodeUpgradeLatest')} role="img">
            <CheckCircleOutlined style={{ color: '#059669' }} />
          </span>
        </Tooltip>
      );
    case 'ahead':
      // leading build (node newer than the latest node release): green check
      // with a "leading build" tooltip, never an upgrade/downgrade offer.
      return (
        <Tooltip title={t('nodeVersionAhead')}>
          <span style={tapStyle} aria-label={t('nodeVersionAhead')} role="img">
            <CheckCircleOutlined style={{ color: '#059669' }} />
          </span>
        </Tooltip>
      );
    case 'docker':
      return (
        <Tooltip title={t('nodeUpgradeDocker')}>
          <span style={tapStyle} aria-label={t('nodeUpgradeDocker')} role="img">
            <CloudServerOutlined style={{ color: '#d97706' }} />
          </span>
        </Tooltip>
      );
    case 'manual':
      return (
        <Tooltip title={t('nodeUpgradeManual')}>
          <span style={tapStyle} aria-label={t('nodeUpgradeManual')} role="img">
            <CloudDownloadOutlined style={{ color: '#a3b1c2' }} />
          </span>
        </Tooltip>
      );
    case 'protocolIncompatible':
      return <Tag color="red" aria-label={t('protocolIncompatible')}>{t('protocolIncompatible')}</Tag>;
    case 'upgradeable':
      return (
        <Tooltip title={t('nodeUpgradeTip').replace('{v}', latestNodeVersion)}>
          <span style={tapStyle} aria-label={t('nodeUpgradeTip').replace('{v}', latestNodeVersion)} role="img">
            <CloudDownloadOutlined style={{ color: 'var(--ant-color-primary, #2f6ecb)' }} />
          </span>
        </Tooltip>
      );
    case 'noControlChannel':
      return (
        <Tooltip title={t('nodeUpgradeNoWs')}>
          <span style={tapStyle} aria-label={t('nodeUpgradeNoWs')} role="img">
            <CloudDownloadOutlined style={{ color: '#a3b1c2' }} />
          </span>
        </Tooltip>
      );
    case 'offline':
    default:
      return (
        <Tooltip title={t('offline')}>
          <span style={tapStyle} aria-label={t('offline')} role="img">
            <CloudDownloadOutlined style={{ color: '#a3b1c2' }} />
          </span>
        </Tooltip>
      );
  }
}
