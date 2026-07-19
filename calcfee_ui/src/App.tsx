import React, { useState, useMemo } from 'react';
import { Table, InputNumber, Button, Select, Space, Tooltip, ConfigProvider, Modal, Typography, Collapse, theme } from 'antd';
import { PlusOutlined, DeleteOutlined, InfoCircleOutlined, CalculatorOutlined } from '@ant-design/icons';
import type { GlobalConfig, ItemData, CalculatedItem } from './utils/Calculator';
import { calculateItem } from './utils/Calculator';
import './index.css';

const { Text } = Typography;
const { Panel } = Collapse;

const generateId = () => Math.random().toString(36).substring(2, 9);

const App: React.FC = () => {
  // Store UI state: taxRate is 17 for 17%
  const [config, setConfig] = useState({
    taxRateUi: 17,
    exchangeRate: 23,
    priceCoefficient: 26,
  });

  const [items, setItems] = useState<ItemData[]>([
    {
      id: generateId(),
      sku: '示例商品A',
      purchasePrice: 15,
      length: 10,
      width: 5,
      height: 5,
      actualWeight: 0.2,
      profitCoefficient: 1,
      isSample: true,
    },
    {
      id: generateId(),
      sku: '',
      purchasePrice: null,
      length: null,
      width: null,
      height: null,
      actualWeight: null,
      profitCoefficient: 1,
    }
  ]);

  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [currentDetail, setCurrentDetail] = useState<CalculatedItem | null>(null);

  const handleConfigChange = (key: string, value: number | null) => {
    if (value !== null) {
      setConfig(prev => ({ ...prev, [key]: value }));
    }
  };

  const updateItem = (id: string, field: keyof ItemData, value: any) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, [field]: value };

      // 当修改基础物理属性或采购价时，清除人工覆盖的运费，强制重新使用最优运费
      if (['length', 'width', 'height', 'actualWeight', 'purchasePrice'].includes(field)) {
        updated.manualFreightChannel = null;
        updated.manualFreightCost = null;
      }
      return updated;
    }));
  };

  const addItem = () => {
    setItems(prev => [...prev, {
      id: generateId(),
      sku: '',
      purchasePrice: null,
      length: null,
      width: null,
      height: null,
      actualWeight: null,
      profitCoefficient: 1,
    }]);
  };

  const deleteItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const showDetail = (record: CalculatedItem) => {
    setCurrentDetail(record);
    setDetailModalVisible(true);
  };

  const calculatedItems: CalculatedItem[] = useMemo(() => {
    // Map UI config to logical config
    const logicalConfig: GlobalConfig = {
      taxRate: config.taxRateUi / 100,
      exchangeRate: config.exchangeRate,
      priceCoefficient: config.priceCoefficient
    };
    return items.map(item => calculateItem(item, logicalConfig));
  }, [items, config]);

  const renderInputNumber = (val: number | null, record: ItemData, field: keyof ItemData, min: number = 0, step?: number) => (
    <InputNumber
      style={{ width: '100%', borderColor: (val === null && !record.isSample) ? '#ffa39e' : undefined }}
      min={min}
      step={step}
      value={val}
      disabled={record.isSample}
      placeholder={record.isSample ? "" : "必填"}
      onChange={v => updateItem(record.id, field, v)}
    />
  );

  const columns = [
    {
      title: 'SKU/品名',
      dataIndex: 'sku',
      width: 120,
      render: (val: string, record: ItemData) => (
        <input
          className="sku-input"
          placeholder="输入SKU/品名"
          value={val}
          disabled={record.isSample}
          style={record.isSample ? { backgroundColor: '#f0f8ff', color: '#0066cc', fontWeight: 700, cursor: 'not-allowed', border: '1px solid #cce0ff' } : {}}
          onChange={e => updateItem(record.id, 'sku', e.target.value)}
        />
      ),
    },
    {
      title: '采购价(¥)',
      dataIndex: 'purchasePrice',
      width: 90,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'purchasePrice')
    },
    {
      title: '长(cm)',
      dataIndex: 'length',
      width: 75,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'length')
    },
    {
      title: '宽(cm)',
      dataIndex: 'width',
      width: 75,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'width')
    },
    {
      title: '高(cm)',
      dataIndex: 'height',
      width: 75,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'height')
    },
    {
      title: '实重(kg)',
      dataIndex: 'actualWeight',
      width: 85,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'actualWeight', 0, 0.01)
    },
    {
      title: '利润系数',
      dataIndex: 'profitCoefficient',
      width: 85,
      render: (val: number | null, record: ItemData) => renderInputNumber(val, record, 'profitCoefficient', 0, 0.1)
    },
    {
      title: '全渠道运费预测',
      key: 'allFreights',
      width: 300,
      render: (_: any, record: CalculatedItem) => {
        if (!record.isComplete) return <Text type="secondary">请补全基础参数...</Text>;
        return (
          <div className="freights-container">
            {record.freights.map(f => {
              const isOptimal = record.optimalFreight?.channelName === f.channelName;
              const isRejected = f.cost === '拒收' || f.cost === '不适用';
              let className = 'freight-tag';
              if (isOptimal) className += ' optimal';
              else if (isRejected) className += ' rejected';

              const text = typeof f.cost === 'number' ? `¥${f.cost}` : f.cost;

              return (
                <Tooltip key={f.channelName} title={`${f.channelName} (计费重: ${f.chargeWeight || '-'})`}>
                  <span className={className}>
                    {f.channelName.substring(0, 2)}:{text}
                  </span>
                </Tooltip>
              );
            })}
          </div>
        );
      }
    },
    {
      title: '最终采纳运费',
      key: 'selectedFreight',
      width: 150,
      render: (_: any, record: CalculatedItem) => {
        if (!record.isComplete) return null;

        const options = record.freights
          .filter(f => typeof f.cost === 'number')
          .map(f => ({
            label: (
              <span style={{ fontWeight: record.optimalFreight?.channelName === f.channelName ? 'bold' : 'normal', color: record.optimalFreight?.channelName === f.channelName ? '#10b981' : 'inherit' }}>
                {f.channelName} (¥{f.cost})
              </span>
            ),
            value: f.channelName,
            cost: f.cost as number
          }));

        return (
          <Select
            style={{ width: '100%' }}
            value={record.selectedFreight?.channelName || undefined}
            disabled={record.isSample}
            onChange={(val, option: any) => {
              updateItem(record.id, 'manualFreightChannel', val);
              updateItem(record.id, 'manualFreightCost', option?.cost);
            }}
            options={options}
            placeholder="选择渠道"
          />
        );
      }
    },
    {
      title: '总成本(¥)',
      dataIndex: 'totalCostRMB',
      width: 80,
      render: (val: number, record: CalculatedItem) => record.isComplete ? `¥${val.toFixed(2)}` : '-'
    },
    {
      title: '产品售价(円)',
      dataIndex: 'sellingPriceJPY',
      width: 90,
      render: (val: number, record: CalculatedItem) => record.isComplete ? (
        <span style={{ fontWeight: 600, color: '#0ea5e9' }}>円{Math.round(val).toLocaleString()}</span>
      ) : '-'
    },
    {
      title: '利润率',
      dataIndex: 'profitMargin',
      width: 80,
      render: (val: number, record: CalculatedItem) => {
        if (!record.isComplete) return '-';
        const pct = (val * 100).toFixed(1) + '%';
        let cls = 'profit-medium';
        if (val >= 0.3) cls = 'profit-high';
        else if (val < 0.15) cls = 'profit-low';
        return <span className={cls}>{pct}</span>;
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 90,
      render: (_: any, record: CalculatedItem) => (
        <Space>
          <Tooltip title="计算过程与公式">
            <Button type="text" style={{ color: '#4f46e5' }} icon={<CalculatorOutlined />} onClick={() => showDetail(record)} />
          </Tooltip>
          {!record.isSample && (
            <Button type="text" danger icon={<DeleteOutlined />} onClick={() => deleteItem(record.id)} />
          )}
        </Space>
      )
    }
  ];

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#4f46e5',
          borderRadius: 8,
          fontFamily: "'Outfit', -apple-system, sans-serif",
          colorBgContainer: '#ffffff',
        },
        components: {
          Table: {
            headerBg: '#f8fafc',
            headerColor: '#1e293b',
            borderColor: '#f1f5f9',
          }
        }
      }}
    >
      <div className="app-container">
        {/* 全局参数配置区 */}
        <div className="panel">
          <div className="panel-header">
            <span className="panel-header-title"><InfoCircleOutlined /> 全局核算配置</span>
          </div>
          <div className="config-grid">
            <div className="config-item">
              <label>税率 (%)</label>
              <InputNumber style={{ width: '100%' }} min={0} step={1} value={config.taxRateUi} onChange={v => handleConfigChange('taxRateUi', v)} />
            </div>
            <div className="config-item">
              <label>汇率</label>
              <InputNumber style={{ width: '100%' }} min={0} value={config.exchangeRate} onChange={v => handleConfigChange('exchangeRate', v)} />
            </div>
            <div className="config-item">
              <label>售价系数</label>
              <InputNumber style={{ width: '100%' }} min={0} value={config.priceCoefficient} onChange={v => handleConfigChange('priceCoefficient', v)} />
            </div>
          </div>
        </div>

        {/* 核心工作台 */}
        <div className="panel">
          <div className="panel-header">
            <span className="panel-header-title">单品录入与计算区</span>
            <Space>
              <Button type="primary" size="large" icon={<PlusOutlined />} onClick={addItem}>新增商品行</Button>
            </Space>
          </div>
          <Table
            dataSource={calculatedItems}
            columns={columns as any}
            rowKey="id"
            pagination={false}
            bordered
            size="small"
          />
        </div>

        {/* 详情与公式模态框 */}
        <Modal
          title={`计算溯源详情 - ${currentDetail?.sku || '未命名商品'}`}
          open={detailModalVisible}
          onOk={() => setDetailModalVisible(false)}
          onCancel={() => setDetailModalVisible(false)}
          footer={<Button type="primary" onClick={() => setDetailModalVisible(false)}>关闭</Button>}
          width={650}
          bodyStyle={{ padding: '16px 0' }}
        >
          {currentDetail && (
            <div style={{ maxHeight: '60vh', overflowY: 'auto', padding: '0 24px' }}>
              {!currentDetail.isComplete ? (
                <Text type="danger">请先在表格中补全必填参数（带有红色边框），系统才能为您进行公式测算。</Text>
              ) : (
                <Collapse defaultActiveKey={['0', `${currentDetail.logGroups.length - 1}`]} ghost>
                  {currentDetail.logGroups.map((group, index) => (
                    <Panel header={<Text strong>{group.title}</Text>} key={index.toString()}>
                      <ul style={{ paddingLeft: 20, margin: 0, color: '#475569', fontSize: 13, lineHeight: 1.8 }}>
                        {group.logs.map((log, logIdx) => (
                          <li key={logIdx}>
                            <span dangerouslySetInnerHTML={{ __html: log.replace(/(¥[\d.]+)/g, '<strong style="color:#0f172a">$1</strong>').replace(/(円[\d.]+)/g, '<strong style="color:#4f46e5">$1</strong>') }} />
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  ))}
                </Collapse>
              )}
            </div>
          )}
        </Modal>
      </div>
    </ConfigProvider>
  );
};

export default App;
