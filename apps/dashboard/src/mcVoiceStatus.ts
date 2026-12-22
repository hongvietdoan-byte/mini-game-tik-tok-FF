import type { McVoiceStatusCode } from './api/client';

export type McVoiceStatusPresentation = { text: string; tone: 'ready' | 'warning' | 'checking' };

export function mcVoiceStatusPresentation(status: McVoiceStatusCode): McVoiceStatusPresentation {
  switch (status) {
    case 'READY': return { text: 'Giọng MC sẵn sàng', tone: 'ready' };
    case 'MISSING_CONFIG': return { text: 'Chưa có giọng MC: chỉ hiện chữ. Mở lại game bằng CHAY_GAME.', tone: 'warning' };
    case 'AUTH_ERROR': return { text: 'Dịch vụ giọng từ chối đăng nhập: MC chỉ hiện chữ. Cần đổi mã rồi mở lại game.', tone: 'warning' };
    case 'UNREACHABLE': return { text: 'Không kết nối được giọng MC: chỉ hiện chữ. Kiểm tra mạng.', tone: 'warning' };
    case 'CHECKING': return { text: 'Đang kiểm giọng MC…', tone: 'checking' };
  }
}
