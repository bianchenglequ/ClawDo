# OpenClaw 客户端管理工具

## 项目简介

OpenClaw 客户端管理工具是一个跨平台的命令行应用程序，用于简化 OpenClaw AI 客户端的安装、配置和管理。它提供了友好的交互式界面，帮助用户轻松完成 OpenClaw 的安装、更新、配置和服务管理等操作。

### 主要功能

- **一键安装/更新**：自动检测并安装最新版本的 OpenClaw
- **服务管理**：方便地重启 OpenClaw Gateway 服务
- **配置管理**：在新窗口中启动 OpenClaw 配置向导
- **卸载功能**：干净地卸载 OpenClaw
- **跨平台支持**：兼容 Windows、macOS 和 Linux
- **友好界面**：使用彩色文本和交互式菜单，提供良好的用户体验

### 技术特点

- 使用 Node.js 开发，跨平台兼容
- 基于 inquirer 实现交互式命令行界面
- 使用 chalk 和 figlet 美化输出
- 支持异步操作和现代 JavaScript 特性
- 使用 pkg 工具将 Node.js 应用打包为可执行文件

## 使用说明

### 环境要求

- Node.js 18 或更高版本（如果直接运行源代码）
- 或使用打包好的可执行文件（无需 Node.js）

### 运行方式

#### 方式一：使用可执行文件（推荐）

1. 从 `dist` 目录获取适合您系统的可执行文件：
   - Windows：`openclaw-client-win-*.exe`
   - macOS：`openclaw-client-darwin`
   - Linux：`openclaw-client-linux`

2. 直接运行可执行文件，无需安装 Node.js

#### 方式二：直接运行源代码

1. 克隆或下载项目到本地
2. 安装依赖：
   ```bash
   npm install
   ```
3. 运行程序：
   ```bash
   npm start
   ```
   或
   ```bash
   node src/main.js
   ```

### 操作指南

运行程序后，您将看到以下主菜单选项：

1. **安装/更新 OpenClaw**
   - 如果 OpenClaw 未安装，将自动安装最新版本
   - 如果已安装，将检查并更新到最新版本
   - 支持静默安装选项

2. **重启 Gateway 服务**
   - 重启 OpenClaw Gateway 服务
   - 自动检测服务状态
   - 处理服务启动失败的情况

3. **OpenClaw 配置**
   - 在新窗口中启动 OpenClaw 配置向导
   - 引导您完成 API Key、模型服务等配置
   - 配置完成后自动保存

4. **卸载 OpenClaw**
   - 完全卸载 OpenClaw 及其相关组件
   - 清理配置文件和服务

5. **退出**
   - 退出程序

### 配置说明

配置命令 `openclaw config` 将在新窗口中打开配置向导，帮助您完成以下配置：

- API Key 设置
- 模型服务配置
- 系统参数调整
- 高级选项配置

## 各平台打包教程

### 准备工作

1. 克隆或下载项目到本地
2. 安装依赖：
   ```bash
   npm install
   ```
3. 安装 pkg 工具（如果尚未安装）：
   ```bash
   npm install -g pkg
   ```

### Windows 平台打包

#### 命令行方式

```bash
npm run build-win
```

或手动执行：

```bash
pkg . --targets node18-win-x64 --output dist/openclaw-client-win.exe
```

#### 生成文件

- 输出文件：`dist/openclaw-client-win.exe`
- 支持 Windows 64位系统（Windows 7 或更高版本）

### macOS 平台打包

#### 命令行方式

```bash
pkg . --targets node18-macos-x64 --output dist/openclaw-client-darwin
```

#### 生成文件

- 输出文件：`dist/openclaw-client-darwin`
- 支持 macOS 64位系统（macOS 10.13 或更高版本）
- 注意：可能需要设置执行权限：
  ```bash
  chmod +x dist/openclaw-client-darwin
  ```

### Linux 平台打包

#### 命令行方式

```bash
pkg . --targets node18-linux-x64 --output dist/openclaw-client-linux
```

#### 生成文件

- 输出文件：`dist/openclaw-client-linux`
- 支持 Linux 64位系统（Ubuntu 18.04 或更高版本）
- 注意：可能需要设置执行权限：
  ```bash
  chmod +x dist/openclaw-client-linux
  ```

### 批量打包所有平台

使用内置的 build 命令可以同时打包三个平台：

```bash
npm run build
```

这将生成以下文件：
- Windows：`dist/openclaw-client-win.exe`
- macOS：`dist/openclaw-client-darwin`
- Linux：`dist/openclaw-client-linux`

## 项目结构

```
openclaw-client/
├── src/
│   ├── modules/          # 核心功能模块
│   │   ├── chat.js       # 聊天功能
│   │   ├── installer.js  # 安装管理
│   │   ├── model-config-manager.js  # 模型配置管理
│   │   ├── model-configurator.js    # 模型配置器
│   │   └── skills-manager.js        # 技能管理
│   ├── utils/            # 工具类
│   │   └── os-detector.js           # 操作系统检测
│   └── main.js           # 主程序入口
├── dist/                 # 打包输出目录
├── .gitignore            # Git 忽略文件
├── .pkg.json             # pkg 打包配置
├── package.json          # 项目配置和依赖
└── README.md             # 项目文档
```

## 依赖说明

| 依赖包 | 用途 | 版本 |
|-------|------|------|
| chalk | 命令行彩色输出 | ^4.1.2 |
| figlet | 生成 ASCII 艺术字 | ^1.7.0 |
| inquirer | 交互式命令行界面 | ^8.2.7 |
| ws | WebSocket 客户端 | ^8.16.0 |

## 注意事项

1. 确保您的系统符合 Node.js 18 或更高版本的要求（如果直接运行源代码）
2. 打包后的可执行文件不需要 Node.js 环境，但需要相应平台的支持
3. 在 Windows 平台上，可能需要管理员权限才能安装和管理服务
4. 配置功能会在新窗口中打开，确保您的系统允许弹出新窗口

## 许可证

MIT License

## 作者信息

公众号：编程乐趣
欢迎关注公众号，加入 OpenClaw 交流群！
