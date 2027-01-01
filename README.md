# PaperCast Web / 墨投网页版

A bilingual, local-first Windows app for preparing images and sending them to compatible Wi-Fi e-paper displays. No cloud account, external service, or npm package is required.

**English | [简体中文](#简体中文)**

## Features
- Chinese / English switch, remembered locally.
- Import JPEG, PNG, WebP, GIF or BMP images; 800 × 480 preview.
- Six-color (black, white, yellow, red, blue, green) and three-color (black, white, red) quantization, fit/fill, dithering.
- 16-code calibration **(not 16 distinct physical colors)**, PNG and packed 4-bit BIN export.
- Temporary, single-device local MQTT 3.1 / HTTP transfer with status and a matching display receipt.
- No image uploads, analytics or saved API keys.

## Quick start (Windows)
1. Install [Node.js](https://nodejs.org/) 22 or later.
2. On GitHub choose **Code → Download ZIP**, then extract all files.
3. Double-click `Start-PaperCast.cmd`, or open a terminal in the folder and run `node server.js`.
4. Open [http://127.0.0.1:8766/](http://127.0.0.1:8766/) in Chrome or Edge.

To stop a transfer, click **Stop transfer / close listener**. Stop the local server with Ctrl+C in the terminal.

## Connect a compatible display

This beta targets a legacy 800 × 480, 4-bit panel protocol. Six independent colors are confirmed on one older iPhone-controlled test panel. Windows loopback transfer and browser language switch were tested; physical Windows-to-screen refresh and other hardware models remain unverified.

- Use a trusted private network. Record the panel's original Broker and port before changing anything.
- Select the Windows computer's local IPv4 adapter. Enter your own display's IP, MAC and existing 24-character API key. The screen must be on the same subnet.
- Set the panel Broker to that Windows IP and port **8883**. Preserve all other settings. If necessary, briefly press R after starting a transfer; do not press K or factory-reset.
- Allow incoming 8883 (MQTT) and 3000 (temporary image HTTP) only on your trusted private Windows network if prompted. Do not expose ports to the internet. UI is bound to 127.0.0.1:8766.
- The legacy panel transport is plaintext. Do not use it on an untrusted or public network. The app attempts to verify the peer IP/MAC and the online report/API key, checks a battery reply, and supplies a temporary random image URL. A display receipt is not a substitute for checking the screen.
- Restore the original Broker to use a different local controller again. No device firmware or Wi-Fi credentials are installed by this app.

## Tests

`node test.js` runs a synthetic localhost MQTT/HTTP round trip with a CRC-checked 192,000-byte image and matching display receipt. For the browser test, run the local web server, then `node test-language.js` on Windows with Chrome installed in its standard Program Files location. It uses a temporary Chrome profile and fake inputs. It does not send anything to a physical panel.

## 简体中文

**墨投网页版 1.1 beta**：Windows 本地运行、无需 npm 依赖，支持中英文切换、图片上传、六色/三色转换、缩放裁剪、抖动、16 色码校准、PNG/BIN 导出及局域网发送。

1. 安装 Node.js 22 或以上；从 GitHub 下载 ZIP，解压。
2. 双击 `Start-PaperCast.cmd` 或运行 `node server.js`，浏览器打开 http://127.0.0.1:8766/。
3. 记录原设备 Broker 和端口。将 Broker 改为电脑局域网 IP、端口 8883，其他设置（含 API Key）不变。
4. 网页中填入自己设备 IP、MAC、原 API Key，发送并按需短按 R。请勿按 K 或恢复出厂。恢复旧 Broker 后可切回其他控制器。
5. 设备连接仅适用于受信任的私有网络；控制页只监听本机，临时图像端口 3000，勿映射至公网。

兼容 800×480、4-bit 旧协议的待验证设备。模拟传输与 Windows Chrome 双语切换已测试；实体屏实际刷新、其他型号和固件兼容性尚未验证。16 色码测试并不代表支持 16 种物理颜色。

## License

[MIT](LICENSE). Contributions and bug reports are welcome. This is an independent community project, not the manufacturer's official software.


## 1.2 beta – Wi-Fi pairing and connection check / 配网设置

For compatible K/R-button Wi-Fi displays, the new bilingual setup panel implements four practical steps: generate a local provisioning QR, enter pairing mode, connect your phone to the display hotspot, and scan/review/submit on the display's own configuration page. The QR uses the documented local setup form at `http://10.0.0.1/index.html` with SSID, password, WPA2 (`auth=3`), visible network (`hidden=0`), private IPv4 MQTT Broker, port and existing product key. Use **2.4 GHz Wi-Fi**, keep the original device parameters, and check the exact model's guide before using its K/R buttons. The setup link includes credentials: do not share, screenshot or upload it. Generate it on your own computer, scan with your own phone connected to the device hotspot, then clear it. No cloud API or third-party QR service is used; only the display's own page submits settings. The official guide is available at [Picksmart](https://www.picksmarten.com/operation-guide-of-wifi-electronic-nameplate).

For local PC operation, select the active private network adapter, use its IP and port 8883 as Broker, and record the old Broker first. Use the existing product key. After pairing, find the new display IP/MAC via your authorized router's DHCP list, enter the device details and choose **Test connection (no screen refresh)**. This verifies the selected peer, its MQTT online identity and a matching battery reply without opening image port 3000 or sending a display command. A working connection is not proof of physical image refresh. The panel firmware is unchanged. QR content is a documented format, not a guarantee of other manufacturers/firmware. Actual hardware pairing must be verified.

新增 4.2–4.5 配网流程：在本地输入目标 Wi-Fi、密码、MQTT 服务器、端口及原产品 Key，生成二维码；按对应型号的说明进入绑定模式；手机连接屏幕热点；扫码进入屏幕自己的配网页面，核对无误后亲自提交。支持已核实的 WPA2、非隐藏 2.4 GHz 网络格式，二维码包含敏感信息，不得转发。输入与二维码不上传、不持久化。测试连接只验证在线身份和电量回复，不发送图片、不打开图像端口。实体配网尚需验证。保留原配置，不恢复出厂。

The bundled offline QR library is qrcode-generator 1.4.4 by Kazuhiko Arase, MIT (see `vendor/LICENSE-qrcode.txt`). There are no runtime npm dependencies. Run `node test-setup.js` for synthetic connection and API checks; `node test-qr.js` checks link escaping, constraints and QR creation. The browser test uses Chrome (or set `PAPERCAST_CHROME` to an installed Chromium path).
