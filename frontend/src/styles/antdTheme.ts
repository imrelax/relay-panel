import type { ThemeConfig } from 'antd';

// RelayPanel — "雾蓝 / Mist Blue".
// Pale blue navigation and page canvas, white cards, and a consistent panel-blue accent.
export const rpTheme: ThemeConfig = {
  token: {
    colorPrimary: '#2f6ecb',
    colorInfo: '#2f6ecb',
    colorInfoBg: '#edf4ff',
    colorInfoBorder: '#cbdcf4',
    colorSuccess: '#059669',
    colorWarning: '#d97706',
    colorError: '#e11d48',
    colorLink: '#2866bc',
    colorLinkHover: '#2058a8',
    borderRadius: 8,
    borderRadiusSM: 6,
    borderRadiusLG: 12,
    colorBgLayout: '#f1f6fd',
    colorBgContainer: '#ffffff',
    colorText: '#172b47',
    colorTextSecondary: '#53677f',
    colorTextTertiary: '#7e90a7',
    colorTextDescription: '#53677f',
    colorBorder: '#dce6f2',
    colorBorderSecondary: '#e6edf6',
    fontWeightStrong: 500,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", ' +
      '"Helvetica Neue", Arial, "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", ' +
      '"Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
    fontFamilyCode:
      '"JetBrains Mono", "Cascadia Mono", "Cascadia Code", "SF Mono", ui-monospace, ' +
      'Menlo, Consolas, monospace',
  },
  components: {
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      itemColor: '#334b67',
      itemHoverColor: '#245fae',
      itemHoverBg: '#e7f1fe',
      itemSelectedBg: '#dfeeff',
      itemSelectedColor: '#205fb5',
      activeBarBorderWidth: 0,
      itemBorderRadius: 9,
      itemMarginInline: 12,
      itemMarginBlock: 4,
      itemHeight: 44,
    },
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
      fontWeight: 500,
      controlHeight: 34,
      controlHeightLG: 42,
      controlHeightSM: 28,
    },
    Input: {
      controlHeight: 34,
      controlHeightLG: 42,
      activeShadow: '0 0 0 3px rgba(47, 110, 203, 0.14)',
    },
    InputNumber: {
      controlHeight: 34,
      activeShadow: '0 0 0 3px rgba(47, 110, 203, 0.14)',
    },
    Select: {
      controlHeight: 34,
      controlHeightLG: 42,
    },
    Card: {
      borderRadiusLG: 12,
      headerFontSize: 15,
    },
    Tooltip: {
      colorBgSpotlight: '#18181b',
      borderRadius: 8,
    },
    Table: {
      headerBg: '#f5f8fd',
      headerColor: '#53677f',
      rowHoverBg: '#f2f7fe',
      borderColor: '#e4ebf4',
    },
    Modal: {
      borderRadiusLG: 14,
    },
    Layout: {
      bodyBg: '#f1f6fd',
      headerBg: 'rgba(255, 255, 255, 0.90)',
      siderBg: '#ffffff',
      triggerBg: '#ffffff',
      triggerColor: '#52708f',
    },
  },
};
