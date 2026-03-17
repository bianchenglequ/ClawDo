#!/usr/bin/env node

const chalk = require('chalk');
const figlet = require('figlet');
const inquirer = require('inquirer');
const readline = require('readline');
const { OSDetector } = require('./utils/os-detector.js');
const { OpenClawInstaller } = require('./modules/installer.js');
const { ModelConfigurator } = require('./modules/model-configurator.js');

/**
 * OpenClaw 客户端主程序
 */
class OpenClawClient {
  constructor() {
    this.osDetector = OSDetector;
    this.installer = new OpenClawInstaller();
    this.modelConfigurator = new ModelConfigurator();
    
    this.isOpenClawInstalled = false;
  }
  
  /**
   * 显示欢迎界面
   */
  displayWelcome() {
    console.clear();
    
    // 显示标题
    console.log(chalk.yellow(figlet.textSync('OpenClaw', { horizontalLayout: 'full' })));
    console.log(chalk.green('=== AI 客户端管理工具 ==='));
    console.log('');
    
    // 显示系统信息
    const osInfo = this.osDetector.getOSInfo();
    console.log(chalk.white(`当前系统: ${osInfo.fullName}`));
    console.log(chalk.white(`架构: ${osInfo.arch}`));
    console.log(chalk.white(``));
    console.log(chalk.cyan('🔍 作者信息：公众号：编程乐趣'));
    console.log(chalk.cyan('欢迎关注公众号，加入 OpenClaw 交流群！'));
    console.log(chalk.white(``));
  }
  
  /**
   * 检查 OpenClaw 安装状态
   */
  async checkInstallation() {
    this.isOpenClawInstalled = await this.installer.isInstalled();
    
    if (this.isOpenClawInstalled) {
      const version = await this.installer.getCurrentVersion();
      console.log(chalk.green(`✅ OpenClaw 已安装 (${version})`));
    } else {
      console.log(chalk.yellow('⚠️ OpenClaw 未安装'));
    }
    
    console.log('');
  }
  
  /**
   * 显示主菜单
   */
  async showMainMenu() {
    const choices = [
      { name: '安装/更新 OpenClaw', value: 'install', enabled: true },
      { name: '重启 Gateway 服务', value: 'start-openclaw', enabled: true }, // 始终启用，让用户可以尝试重启服务
      { name: 'OpenClaw 配置', value: 'openclaw-config', enabled: this.isOpenClawInstalled },
      { name: '卸载 OpenClaw', value: 'uninstall', enabled: this.isOpenClawInstalled },
      { name: '退出', value: 'exit', enabled: true }
    ];
    
    // 根据安装状态过滤选项
    const availableChoices = choices.map(choice => ({
      ...choice,
      disabled: !choice.enabled ? '需要先安装 OpenClaw' : false
    }));
    
    const choice = await inquirer.prompt({
      type: 'list',
      name: 'action',
      message: '请选择操作:',
      choices: availableChoices
    });
    
    return choice.action;
  }
  
  /**
   * 执行安装流程
   */
  async handleInstall() {
    console.log(chalk.blue('=== OpenClaw 安装/更新 ==='));
    
    if (this.isOpenClawInstalled) {
      const { confirm } = await inquirer.prompt({
        type: 'confirm',
        name: 'confirm',
        message: 'OpenClaw 已安装，是否更新？',
        default: true
      });
      
      if (!confirm) {
        return;
      }
    }
    
    const { confirm } = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: `确定要${this.isOpenClawInstalled ? '更新' : '安装'} OpenClaw 吗？`,
      default: true
    });
    
    if (confirm) {
      const success = await this.installer.install((output) => {
        console.log(output);
      });
      
      if (success) {
        console.log('');
        console.log(chalk.green('=== 安装完成 ==='));
        
        // 直接安装Gateway服务（根据用户要求去掉检查步骤）
        console.log(chalk.blue('正在安装 Gateway 服务...'));
        try {
          await this.installer.installGateway((output) => {
            console.log(output);
          });
        } catch (installError) {
          console.log(chalk.red(`Gateway 服务安装失败: ${installError.message}`));
        }
        
        // 给服务一些时间初始化
        console.log(chalk.gray('服务启动中...'));
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        console.log(chalk.blue('📢 如需重新配置，请在主菜单中选择 "OpenClaw 配置"'));
        
        // 更新安装状态
        this.isOpenClawInstalled = true;
      }
    }
  }
  
  /**
   * 执行模型配置
   */
  async handleModelConfig() {
    await this.modelConfigurator.configure();
  }
  

  
  /**
   * 执行 Gateway 服务安装
   */
  async handleGatewayInstall() {
    console.log(chalk.blue('=== 安装 OpenClaw Gateway 服务 ==='));
    
    const { confirm } = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: '确定要安装 Gateway 服务吗？',
      default: true
    });
    
    if (confirm) {
      const success = await this.installer.installGateway((output) => {
        console.log(output);
      });
      
      if (success) {
        console.log(chalk.green('=== Gateway 服务安装完成 ==='));
      }
    }
  }
  
  /**
   * 执行 OpenClaw 配置
   */
  async handleOpenClawConfig() {
    // 优化提示：明确告知用户正在进入配置
    console.log('');
    console.log(chalk.blue('=== OpenClaw 配置 ==='));
    console.log(chalk.yellow('📋 正在进入 OpenClaw 配置界面...'));
    console.log(chalk.white('   欢迎使用 OpenClaw 配置向导！'));
    console.log('');
    
    try {
      const { spawn } = require('child_process');
      
      // 配置命令：使用 'openclaw config'
      const configCommand = 'openclaw config';
      
      console.log(chalk.yellow('🚀 正在启动配置向导...'));
      console.log(chalk.gray(`正在执行命令: ${configCommand}`));
      console.log('');
      
      // 确保所有提示信息都已显示
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // 采用新窗口方式启动配置界面
      console.log(chalk.blue('🎯 正在打开新窗口启动配置向导...'));
      console.log(chalk.gray('请在新窗口中完成配置操作'));
      console.log('');
      
      // 使用PowerShell在新窗口中执行配置命令
      const process = spawn('powershell.exe', [
        '-Command',
        'Start-Process',
        'powershell.exe',
        '-ArgumentList',
        `'-NoExit', '${configCommand}'`,
        '-WindowStyle',
        'Normal'
      ], {
        shell: true,
        stdio: 'ignore' // 新窗口独立运行
      });
      
      process.on('error', (error) => {
        console.log(chalk.red(''));
        console.log(chalk.red('❌ 配置向导启动失败'));
        console.log(chalk.red(`   错误详情: ${error.message}`));
        console.log(chalk.gray(''));
        console.log(chalk.gray('💡 可能的原因:'));
        console.log(chalk.gray('   - OpenClaw 未正确安装或未添加到系统路径'));
        console.log(chalk.gray('   - 系统权限不足'));
        console.log(chalk.gray(''));
        console.log(chalk.gray('💡 解决方案:'));
        console.log(chalk.gray('   - 先安装 OpenClaw 客户端'));
        console.log(chalk.gray('   - 确保 OpenClaw 已添加到系统环境变量'));
        console.log(chalk.gray('   - 尝试以管理员身份运行此程序'));
        console.log(chalk.gray('   - 或手动运行命令: openclaw configure'));
      });
      
      process.on('close', (code) => {
        console.log(chalk.blue(''));
        console.log(chalk.blue('✨ 请在新窗口中完成配置操作'));
      });
      
    } catch (error) {
      console.log(chalk.red(''));
      console.log(chalk.red(`❌ 配置过程中出错: ${error.message}`));
      console.log(chalk.gray('💡 请检查系统环境和权限设置'));
    }
  }

  /**
   * 执行 OpenClaw 卸载
   */
  async handleUninstall() {
    console.log(chalk.blue('=== 卸载 OpenClaw ==='));
    
    const { confirm } = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: '确定要卸载 OpenClaw 吗？这将删除所有相关文件。',
      default: false
    });
    
    if (confirm) {
      const success = await this.installer.uninstall((output) => {
        console.log(output);
      });
      
      if (success) {
        // 更新安装状态
        this.isOpenClawInstalled = false;
        console.log(chalk.green('=== OpenClaw 卸载完成 ==='));
      }
    }
  }
  
  /**
   * 重启 OpenClaw Gateway 服务
   */
  async handleStartOpenClaw() {
    // 立即显示选择反馈，确保用户知道操作已开始
    console.log('');
    console.log(chalk.blue('=== 重启 OpenClaw Gateway 服务 ==='));
    console.log(chalk.yellow('🚀 正在重启 OpenClaw Gateway 服务...'));
    console.log(chalk.gray('正在执行命令: openclaw gateway restart'));
    console.log(chalk.gray('命令执行可能需要数十秒时间，请耐心等待...'));
    console.log('');
    console.log(chalk.white('🔄 正在执行重启操作...'));
    console.log('');
    
    try {
      // 检查OpenClaw是否已安装
      const isInstalled = await this.installer.isInstalled(null, true);
      
      if (!isInstalled) {
        console.log(chalk.yellow('⚠️  OpenClaw 未正确安装或未添加到系统路径'));
        console.log(chalk.gray(''));
        console.log(chalk.gray('💡 解决方案:'));
        console.log(chalk.gray('   - 先安装 OpenClaw'));
        console.log(chalk.gray('   - 确保 OpenClaw 已添加到系统路径'));
        console.log(chalk.gray('   - 尝试以管理员身份运行此程序'));
        return;
      }
      
      const { spawn } = require('child_process');
      
      // 捕获命令输出，以便更好地判断重启是否成功
      let output = '';
      const process = spawn('openclaw', ['gateway', 'restart'], {
        shell: true,
        stdio: ['inherit', 'pipe', 'pipe'] // 捕获 stdout 和 stderr
      });
      
      // 捕获标准输出
      process.stdout.on('data', (data) => {
        const outputStr = data.toString();
        output += outputStr;
        process.stdout.write(outputStr); // 实时显示输出
      });
      
      // 捕获标准错误
      process.stderr.on('data', (data) => {
        const errorStr = data.toString();
        output += errorStr;
        process.stderr.write(errorStr); // 实时显示错误
      });
      
      process.on('error', (error) => {
        console.log(chalk.red('❌ 重启命令执行失败'));
        console.log(chalk.red(`   错误详情: ${error.message}`));
        console.log(chalk.gray(''));
        console.log(chalk.gray('💡 可能的原因:'));
        console.log(chalk.gray('   - OpenClaw 未正确安装'));
        console.log(chalk.gray('   - OpenClaw 未添加到系统路径'));
        console.log(chalk.gray('   - 系统权限不足'));
        console.log(chalk.gray(''));
        console.log(chalk.gray('💡 解决方案:'));
        console.log(chalk.gray('   - 检查 OpenClaw 安装状态'));
        console.log(chalk.gray('   - 尝试以管理员身份运行此程序'));
        console.log(chalk.gray('   - 手动执行命令: openclaw gateway restart'));
      });
      
      process.on('close', (code) => {
        console.log('');
        
        // 改进成功判断逻辑：即使退出码不是0，如果输出包含"Restarted"或"重启"等关键词，也可能表示成功
        const isSuccess = code === 0 || /Restarted|重启|成功/.test(output);
        
        if (isSuccess) {
          console.log(chalk.green('✅ OpenClaw Gateway 服务重启成功！'));
          console.log(chalk.gray(''));
          console.log(chalk.gray('💡 提示:'));
          console.log(chalk.gray('   - 服务重启后可能需要几秒钟时间才能完全恢复'));
          console.log(chalk.gray('   - 可以使用 openclaw gateway status 检查服务状态'));
          
          // 如果退出码非0但实际上成功了，给出额外说明
          if (code !== 0) {
            console.log(chalk.gray(''));
            console.log(chalk.gray('📝 说明:'));
            console.log(chalk.gray('   - 虽然命令返回非零退出码，但从输出判断服务已成功重启'));
            console.log(chalk.gray('   - 这可能是由于端口检查或健康检查超时导致的'));
          }
        } else {
          console.log(chalk.yellow(`⚠️  OpenClaw Gateway 服务重启已退出（退出码: ${code}）`));
          console.log(chalk.gray(''));
          console.log(chalk.gray('💡 建议操作:'));
          console.log(chalk.gray('   - 检查服务状态: openclaw gateway status'));
          console.log(chalk.gray('   - 尝试手动重启: openclaw gateway stop && openclaw gateway start'));
          console.log(chalk.gray('   - 查看详细日志获取更多信息'));
        }
      });
      
    } catch (error) {
      console.log(chalk.red(`❌ 重启过程中出错: ${error.message}`));
      console.log(chalk.gray('💡 请检查系统环境和权限设置'));
    }
  }
  
  /**
   * 显示退出信息
   */
  displayExit() {
    console.log('');
    console.log(chalk.green('感谢使用 OpenClaw 客户端！'));
    console.log(chalk.white('再见！'));
    console.log('');
  }
  
  /**
   * 等待用户按键继续
   */
  async waitForUser() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    return new Promise((resolve) => {
      rl.question(chalk.yellow('按回车键继续...'), () => {
        rl.close();
        resolve();
      });
    });
  }
  
  /**
   * 运行主程序
   */
  async run() {
    try {
      while (true) {
        this.displayWelcome();
        await this.checkInstallation();
        
        const action = await this.showMainMenu();
        
        console.log('');
        
        let skipWait = false;
        
        switch (action) {
          case 'install':
            await this.handleInstall();
            break;
          case 'start-openclaw':
            await this.handleStartOpenClaw();
            skipWait = false; // 确保用户能看到输出后再返回主菜单
            break;
          case 'openclaw-config':
            await this.handleOpenClawConfig();
            skipWait = true; // OpenClaw配置完成后直接返回主菜单，不需要回车确认
            break;
          case 'uninstall':
            await this.handleUninstall();
            break;
          case 'exit':
            this.displayExit();
            return;
        }
        
        // 只有在不需要跳过等待的情况下才执行
        if (!skipWait) {
          await this.waitForUser();
        }
      }
    } catch (error) {
      console.error(chalk.red(`程序出错: ${error.message}`));
      console.error(error.stack);
    }
  }
}

// 导出类，以便测试
module.exports = OpenClawClient;

// 启动程序
const client = new OpenClawClient();
client.run();
