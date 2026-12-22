import { describe, expect, it } from 'vitest';
import { mcVoiceStatusPresentation } from './mcVoiceStatus';

describe('Cinema MC voice status presentation', () => {
  it('shows ready, missing configuration, connection error, and checking states', () => {
    expect(mcVoiceStatusPresentation('READY')).toEqual({ text: 'Giọng MC sẵn sàng', tone: 'ready' });
    expect(mcVoiceStatusPresentation('MISSING_CONFIG')).toEqual({
      text: 'Chưa có giọng MC: chỉ hiện chữ. Mở lại game bằng CHAY_GAME.', tone: 'warning',
    });
    expect(mcVoiceStatusPresentation('AUTH_ERROR')).toEqual({
      text: 'Dịch vụ giọng từ chối đăng nhập: MC chỉ hiện chữ. Cần đổi mã rồi mở lại game.', tone: 'warning',
    });
    expect(mcVoiceStatusPresentation('UNREACHABLE')).toEqual({
      text: 'Không kết nối được giọng MC: chỉ hiện chữ. Kiểm tra mạng.', tone: 'warning',
    });
    expect(mcVoiceStatusPresentation('CHECKING')).toEqual({ text: 'Đang kiểm giọng MC…', tone: 'checking' });
  });
});
