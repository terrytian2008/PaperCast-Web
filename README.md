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

