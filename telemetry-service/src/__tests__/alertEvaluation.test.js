const axios = require('axios');
const { evaluateAlertForReading } = require('../handlers/ingest');

jest.mock('axios');

describe('Alert Evaluation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create an alert when a reading exceeds the max threshold', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        id: 'device-001',
        alert_rules: { temperature: { max: 80, min: -10 } },
      },
    });
    axios.post.mockResolvedValueOnce({ data: { id: 1, status: 'ACTIVE' } });

    await evaluateAlertForReading({
      deviceId: 'device-001',
      metricName: 'temperature',
      value: 95,
      unit: 'C',
    });

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/alerts'),
      expect.objectContaining({
        device_id: 'device-001',
        rule_name: 'temperature',
        metric_value: 95,
      })
    );
  });

  it('should NOT create an alert when a reading is within safe range', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        id: 'device-001',
        alert_rules: { temperature: { max: 80, min: -10 } },
      },
    });

    await evaluateAlertForReading({
      deviceId: 'device-001',
      metricName: 'temperature',
      value: 50,
      unit: 'C',
    });

    expect(axios.post).not.toHaveBeenCalled();
  });
});
