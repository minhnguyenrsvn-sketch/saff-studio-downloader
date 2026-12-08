/**
 * Cấu hình kết nối cho SAFF Studio Downloader
 * Sau khi triển khai file gas/Code.gs lên Google Apps Script (Web App),
 * hãy dán URL Web App vào GAS_API_URL bên dưới rồi push lên GitHub Pages.
 *
 * Người dùng cũng có thể nhập hoặc đổi URL trực tiếp trong biểu tượng Cài đặt (⚙) trên giao diện web.
 */
window.SAFF_CONFIG = {
  // Ví dụ: 'https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxx/exec'
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbx-7O3vZz9HZIN_RHEHhluBqqaQlLJcLB2x_e8lehw2mEgaahhizTrcMDSqGBnZ3Mt6/exec',

  // Thư mục Google Drive mặc định để lưu video tải xuống
  DRIVE_FOLDER_URL: 'https://drive.google.com/drive/folders/1XQXY6sN4hHsgt3LLIYXOhTTw5fHDeHmU',

  // Tự động lưu video vào Google Drive ngay sau khi bấm Tải xuống
  AUTO_SAVE_DRIVE: true,

  // Tùy chọn: Cobalt API URL để mở rộng hỗ trợ YouTube, Instagram, Facebook, X...
  COBALT_API_URL: ''
};
