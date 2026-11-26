# Mèo Nổ 2 — Chơi Online 3D & Đấu Phòng Nhiều Người (`Web3D`)

Phiên bản Web 3D độc lập xây dựng bằng **Three.js + TypeScript + Express/WebSocket**, hỗ trợ trọn bộ **23 loại lá bài** (**Cổ Điển**, **Mèo Sập Hầm**, **Mèo Ôm Bom** và **Hỗn Loạn Đủ 23 Lá**), **5 bàn chơi 3D**, đồng hồ đo **Tỷ Lệ Nổ 3D (`Explodometer`)**, cánh tay mèo 3D vươn ra mỗi khi rút/đập bài, giao diện **100% Tiếng Việt**, cùng chế độ cài đặt **PWA toàn màn hình** trên **iPhone (Safari)** và **Android (Chrome)**.

> Dự án Unity 6 gốc tại `../Assets/` được giữ nguyên vẹn 100%, hoàn toàn tách biệt.

---

## 1. Chơi Trên Máy & Rủ Hội Bạn Cùng Mạng Wi-Fi (Quét QR Vào Bàn Ngay)

### Yêu cầu môi trường
- **Node.js 20+** (đã kiểm thử trên Node `v24.14.1`) và **npm 10+**

### Chạy server phát triển (HMR + WebSocket)
```bash
cd d:\KLTN\DT3\Web3D
npm install
npm run dev
```

- **Trên máy tính**: Mở `http://localhost:5173`
- **Rủ bạn bè vào bàn bằng điện thoại iPhone / Android chung Wi-Fi**:
  1. Bấm **Tạo Phòng Chơi Cùng Bạn** ở màn hình chính.
  2. Tại **Phòng Chờ**, bạn bè chỉ cần mở Camera điện thoại quét **Mã QR** trên màn hình (tự động gắn sẵn IP LAN Wi-Fi từ `/api/lan-info`), hoặc bấm **Sao chép Link Mời** gửi qua Zalo/Messenger (`http://<IP_LAN_CỦA_MÁY>:5173/?room=XXXX`).
  3. Hỗ trợ tối đa **4 ghế quanh bàn** (2–4 người thật, có tuỳ chọn **Tự lấp ghế trống bằng Bot AI**).
  4. Nếu Windows Firewall hỏi quyền lần đầu, hãy tích cho phép Node.js trên **Private networks** (cổng `5173` và `3001`).

---

## 2. Build Production & Chạy Server 1 Cổng Duy Nhất

Đóng gói toàn bộ client 3D vào thư mục `dist/` và phục vụ cả Web 3D lẫn máy chủ WebSocket `/ws` trên một cổng Express duy nhất (mặc định cổng `3000`, hoặc biến môi trường `PORT`):

```bash
cd d:\KLTN\DT3\Web3D
npm run build
npm start
```

Sau đó mở `http://localhost:3000` (hoặc `http://<IP_LAN_CỦA_MÁY>:3000` trên điện thoại cùng Wi-Fi).

---

## 3. Đẩy Lên Git & Đưa Lên Mạng Cho Bạn Bè Chơi Từ Mọi Nơi (4G/5G/Wi-Fi)

Tệp `Web3D/.gitignore` đã được cấu hình sẵn để loại bỏ `node_modules/` và `dist/` trong khi vẫn giữ đầy đủ `public/assets/` khi `git push`. Kết nối WebSocket tự động chuyển sang `wss://` khi chạy trên HTTPS.

### Cách A: Render.com (Miễn phí — 1-Click `render.yaml`)
1. Đẩy thư mục dự án lên GitHub (`package.json`, `render.yaml` và `Dockerfile` nằm ngay tại thư mục gốc của repo).
2. Vào [Render Dashboard](https://dashboard.render.com/), chọn **New -> Blueprint** (tự nhận `render.yaml`) hoặc **New -> Web Service**:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
3. Render sẽ cấp đường dẫn công khai `https://ten-game.onrender.com` — gửi link `?room=XXXX` qua Zalo/Messenger để bạn bè vào bàn từ bất kỳ đâu bằng 4G/5G/Wi-Fi!

### Cách B: Docker / Railway / Fly.io / Cloudflare Tunnel
Dự án có sẵn `Web3D/Dockerfile`:

```bash
cd d:\KLTN\DT3\Web3D
docker build -t meo-no-2-web3d .
docker run -p 3000:3000 meo-no-2-web3d
```

- **Railway.app**: Tạo Project từ GitHub -> đặt Root Directory là `Web3D` -> Railway tự động build và cấp tên miền HTTPS.
- **Mở link Internet tức thì ngay từ máy cá nhân (Cloudflare Tunnel)**:
  Sau khi chạy `npm run build && npm start` ở cổng `3000`, mở thêm 1 cửa sổ terminal chạy `npx cloudflared tunnel --url http://localhost:3000` để nhận ngay link `https://*.trycloudflare.com` cho bạn bè vào chơi qua mạng di động!

---

## 4. Cài Đặt Như Ứng Dụng Toàn Màn Hình Trên Điện Thoại (PWA)

- **iPhone / iPad (Safari)**:
  1. Mở đường dẫn game bằng trình duyệt **Safari**.
  2. Bấm nút **Chia sẻ (Share)** -> chọn **Thêm vào Màn hình chính (Add to Home Screen)**.
  3. Mở từ biểu tượng **Mèo Nổ 2** ngoài màn hình chính để chơi toàn màn hình, tự căn chuẩn tai thỏ / Dynamic Island và bật đầy đủ âm thanh WebAudio!
- **Android (Chrome)**:
  1. Mở đường dẫn game bằng **Chrome**.
  2. Bấm biểu tượng **⋮** -> chọn **Cài đặt ứng dụng (Install app)** / **Thêm vào màn hình chính**.
