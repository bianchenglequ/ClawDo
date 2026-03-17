const os = require('os');
const fs = require('fs');

/**
 * 操作系统识别工具
 */
class OSDetector {
  /**
   * 获取操作系统信息
   * @returns {Object} 包含操作系统类型、平台、版本等信息
   */
  static getOSInfo() {
    const platform = os.platform();
    const arch = os.arch();
    const release = os.release();
    const type = os.type();
    
    let osInfo = {
      platform,
      arch,
      release,
      type,
      isWindows: platform === 'win32',
      isMacOS: platform === 'darwin',
      isLinux: platform === 'linux',
      isWSL: this._isWSL(),
      fullName: this._getFullName(platform, release, type)
    };
    
    return osInfo;
  }
  
  /**
   * 检查是否在 WSL 环境中运行
   * @returns {boolean} 是否为 WSL 环境
   */
  static _isWSL() {
    try {
      const content = fs.readFileSync('/proc/version', 'utf8');
      return content.includes('WSL') || content.includes('Microsoft') || content.includes('microsoft');
    } catch (error) {
      return false;
    }
  }
  
  /**
   * 获取操作系统完整名称
   * @param {string} platform 平台标识
   * @param {string} release 版本号
   * @param {string} type 系统类型
   * @returns {string} 操作系统完整名称
   */
  static _getFullName(platform, release, type) {
    switch (platform) {
      case 'win32':
        return `Windows ${release}`;
      case 'darwin':
        return `macOS ${release}`;
      case 'linux':
        return `${type} ${release}`;
      default:
        return `${platform} ${release}`;
    }
  }
  
  /**
   * 获取适合当前系统的安装命令
   * @returns {Object} 包含安装命令和说明
   */
  static getInstallCommand() {
    const osInfo = this.getOSInfo();
    
    if (osInfo.isWindows) {
      return {
        command: 'iwr -useb https://openclaw.ai/install.ps1 | iex',
        shell: 'powershell',
        description: 'Windows PowerShell 安装命令'
      };
    } else if (osInfo.isMacOS) {
      return {
        command: 'curl -fsSL https://openclaw.ai/install.sh | bash',
        shell: 'bash',
        description: 'macOS 安装命令'
      };
    } else if (osInfo.isLinux || osInfo.isWSL) {
      return {
        command: 'curl -fsSL https://openclaw.ai/install.sh | bash',
        shell: 'bash',
        description: 'Linux/WSL 安装命令'
      };
    } else {
      throw new Error('不支持的操作系统');
    }
  }
  
  /**
   * 获取适合当前系统的命令行提示
   * @returns {string} 命令行提示信息
   */
  static getShellPrompt() {
    const osInfo = this.getOSInfo();
    
    if (osInfo.isWindows) {
      return 'PowerShell>';
    } else {
      return '$';
    }
  }
}

module.exports = { OSDetector };