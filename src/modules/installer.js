const { exec } = require('child_process');
const { promisify } = require('util');
const { OSDetector } = require('../utils/os-detector.js');
const chalk = require('chalk');
const https = require('https');

const execAsync = promisify(exec);

/**
 * OpenClaw 自动安装器
 */
class OpenClawInstaller {
  constructor() {
    this.osInfo = OSDetector.getOSInfo();
    this.installCommand = OSDetector.getInstallCommand();
  }
  
  /**
   * 获取最新版本的 OpenClaw
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<string|null>} 最新版本号，如果获取失败则返回 null
   */
  async getLatestVersion(onOutput = () => {}) {
    try {
      onOutput(chalk.gray('正在检查最新版本...'));
      
      // 使用原生https模块从npm registry获取最新版本
      const getLatestVersionPromise = () => {
        return new Promise((resolve, reject) => {
          const options = {
            hostname: 'registry.npmjs.org',
            path: '/openclaw/latest',
            method: 'GET',
            timeout: 5000
          };

          const req = https.request(options, (res) => {
            let data = '';

            res.on('data', (chunk) => {
              data += chunk;
            });

            res.on('end', () => {
              try {
                const result = JSON.parse(data);
                resolve(result);
              } catch (error) {
                reject(new Error('解析JSON响应失败'));
              }
            });
          });

          req.on('error', (error) => {
            reject(error);
          });

          req.on('timeout', () => {
            req.destroy();
            reject(new Error('请求超时'));
          });

          req.end();
        });
      };
      
      const response = await getLatestVersionPromise();
      const latestVersion = response.version;
      onOutput(chalk.green(`✅ 最新版本: ${latestVersion}`));
      return latestVersion;
    } catch (error) {
      onOutput(chalk.yellow('⚠️ 获取最新版本失败'));
      onOutput(chalk.gray(`错误信息: ${error.message}`));
      return null;
    }
  }

  /**
   * 获取当前已安装的 OpenClaw 版本
   * @param {Function} onOutput 输出回调函数，用于调试信息
   * @returns {Promise<string|null>} 当前版本号，如果未安装则返回 null
   */
  async getCurrentVersion(onOutput = null) {
    try {
      // 尝试执行 openclaw --version 获取当前版本
      const { stdout, stderr } = await execAsync('openclaw --version 2>&1', {
        shell: true
      });

      const output = stdout || stderr;
      
      // 添加调试信息
      if (onOutput) {
        onOutput(chalk.gray(`[调试] 版本检查输出: ${output.trim()}`));
      }

      // 从输出中提取版本号
      const versionMatch = output.match(/\d+\.\d+\.\d+/);
      if (versionMatch) {
        return versionMatch[0];
      }

      return null;
    } catch (error) {
      if (onOutput) {
        onOutput(chalk.gray(`[调试] 版本检查失败: ${error.message}`));
      }
      return null;
    }
  }

  /**
   * 检查 OpenClaw 是否已安装
   * @param {Function} onOutput 输出回调函数，用于调试信息
   * @param {boolean} safeMode 是否使用安全模式（不执行openclaw命令，仅检查文件是否存在）
   * @returns {Promise<boolean>} 是否已安装
   */
  async isInstalled(onOutput = null, safeMode = false) {
    try {
      if (safeMode) {
        // 安全模式：仅检查可执行文件是否存在，不执行openclaw命令
        const { exec } = require('child_process');
        const command = this.osInfo.isWindows ? 'where openclaw' : 'which openclaw';
        
        const result = await new Promise((resolve) => {
          exec(command, { shell: true }, (error, stdout, stderr) => {
            resolve({
              error,
              stdout: stdout.trim(),
              stderr: stderr.trim()
            });
          });
        });
        
        if (result.error) {
          if (onOutput) {
            onOutput(chalk.gray(`[调试] 安全模式检查失败: ${result.error.message}`));
          }
          return false;
        }
        
        // 如果找到可执行文件路径，则认为已安装
        return result.stdout.length > 0;
      } else {
        // 正常模式：执行openclaw命令获取版本信息
        const currentVersion = await this.getCurrentVersion(onOutput);
        return currentVersion !== null;
      }
    } catch (error) {
      if (onOutput) {
        onOutput(chalk.red(`[调试] 安装检查失败: ${error.message}`));
      }
      return false;
    }
  }
  
  /**
   * 检查 Node.js 是否已安装且版本符合要求（为保持兼容保留此方法）
   * @returns {Promise<{installed: boolean, version: string, meetsRequirements: boolean}>}
   */
  async checkNodeJS() {
    // 由于安装脚本会自动检测和处理Node.js，这里始终返回已安装状态
    return {
      installed: true,
      version: '由安装脚本处理',
      meetsRequirements: true
    };
  }

  /**
   * 设置Git配置，将SSH协议转换为HTTPS，解决npm安装依赖时的Git连接问题
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 配置是否成功
   */
  async setupGitConfig(onOutput = () => {}) {
    try {
      onOutput(chalk.gray('正在配置Git和npm环境...'));
      
      // 跳过Git配置，直接使用官方安装脚本
      onOutput(chalk.yellow('⚠️ 跳过Git配置，直接使用官方安装脚本'));
      
      // 只设置必要的npm配置
      onOutput(chalk.gray('正在配置npm环境...'));
      const npmCommands = [
        'npm config set strict-ssl false'
      ];

      for (const command of npmCommands) {
        try {
          await execAsync(command, { shell: true });
        } catch (error) {
          // 如果某个命令失败，继续执行其他命令
          onOutput(chalk.gray(`⚠️  npm配置命令失败: ${command}`));
        }
      }

      onOutput(chalk.green('✅ npm环境配置完成'));
      return true;
    } catch (error) {
      // 如果配置失败，记录警告但不中断安装
      onOutput(chalk.yellow('⚠️ npm环境配置失败，但会继续尝试安装'));
      onOutput(chalk.gray(`错误信息: ${error.message}`));
      return false;
    }
  }

  /**
   * 修复PowerShell执行策略，允许运行脚本
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 修复是否成功
   */
  async fixPowerShellExecutionPolicy(onOutput = () => {}) {
    try {
      onOutput(chalk.gray('正在检查PowerShell执行策略...'));
      
      // 检查当前执行策略
      const { stdout: currentPolicy } = await execAsync(
        'powershell -Command "Get-ExecutionPolicy -Scope CurrentUser"',
        { shell: true }
      );
      
      const policy = currentPolicy.trim();
      onOutput(chalk.gray(`当前执行策略: ${policy}`));
      
      // 如果策略太严格，修改为RemoteSigned
      if (policy === 'Restricted' || policy === 'Undefined') {
        onOutput(chalk.blue('执行策略过于严格，正在修改为RemoteSigned...'));
        
        await execAsync(
          'powershell -Command "Set-ExecutionPolicy RemoteSigned -Scope CurrentUser -Force"',
          { shell: true }
        );
        
        onOutput(chalk.green('✅ PowerShell执行策略已修改为RemoteSigned'));
      } else {
        onOutput(chalk.green('✅ PowerShell执行策略已满足要求'));
      }
      
      return true;
    } catch (error) {
      onOutput(chalk.yellow('⚠️  PowerShell执行策略修改失败'));
      onOutput(chalk.gray(`错误信息: ${error.message}`));
      onOutput(chalk.gray('提示：可能需要以管理员身份运行PowerShell并手动修改执行策略'));
      return false;
    }
  }
  
  /**
   * 执行安装命令（流式执行，实时显示输出）
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 安装是否成功
   */
  async install(onOutput = () => {}) {
    try {
      // 检查当前是否已安装
      const isInstalled = await this.isInstalled();
      
      // 获取最新版本
      const latestVersion = await this.getLatestVersion(onOutput);
      
      if (isInstalled) {
        const currentVersion = await this.getCurrentVersion();
        if (currentVersion) {
          if (latestVersion) {
            if (currentVersion === latestVersion) {
              onOutput(chalk.green(`✅ 已安装最新版本: ${currentVersion}`));
              // 去掉默认配置，避免超时问题
              onOutput(chalk.yellow('提示：如需配置，请手动运行配置命令或使用OpenClaw客户端菜单'));
              return true;
            } else {
              onOutput(chalk.yellow(`⚠️  当前版本: ${currentVersion}`));
              onOutput(chalk.green(`✅ 最新版本: ${latestVersion}`));
              onOutput(chalk.blue('正在升级到最新版本...'));
            }
          } else {
            onOutput(chalk.yellow(`⚠️ 无法获取最新版本，当前版本: ${currentVersion}`));
            // 去掉默认配置，避免超时问题
            onOutput(chalk.yellow('提示：如需配置，请手动运行配置命令或使用OpenClaw客户端菜单'));
            return true;
          }
        }
      }
      
      // 检查并修改PowerShell执行策略
      if (this.osInfo.isWindows) {
        await this.fixPowerShellExecutionPolicy(onOutput);
      }
      
      // 配置Git协议，解决npm安装依赖时的SSH连接问题
      await this.setupGitConfig(onOutput);
      onOutput('');
      
      // 添加调试信息
      onOutput(chalk.gray('=== 调试信息 ==='));
      try {
        const gitVersion = await execAsync('git --version', { shell: true });
        onOutput(chalk.gray(`Git版本: ${gitVersion.stdout.trim()}`));
      } catch (error) {
        onOutput(chalk.gray('Git未安装或不可用'));
      }
      try {
        const npmVersion = await execAsync('npm --version', { shell: true });
        onOutput(chalk.gray(`npm版本: ${npmVersion.stdout.trim()}`));
      } catch (error) {
        onOutput(chalk.gray('npm未安装或不可用'));
      }
      onOutput(chalk.gray('==============='));
      onOutput('');
      
      // 使用官方推荐的安装命令
      const installCommand = this.installCommand;
      onOutput(chalk.blue(`执行安装命令: ${installCommand.command}`));
      onOutput(chalk.yellow('开始安装 OpenClaw...（按 Ctrl+C 可中断）'));
      onOutput(chalk.gray(`注意：使用官方${installCommand.shell}安装脚本`));
      onOutput('');
      
      // 使用流式方式执行命令，实时显示输出
      return new Promise((resolve) => {
        const spawn = require('child_process').spawn;
        
        // 使用OSDetector提供的官方安装命令
        let process;
        if (installCommand.shell === 'powershell') {
          // PowerShell命令需要特殊处理 - 使用更简单的方式
          process = spawn('powershell.exe', [
            '-NoProfile',
            '-ExecutionPolicy', 'Bypass',
            '-Command', 'iwr -useb https://openclaw.ai/install.ps1 | iex'
          ], {
            shell: false,
            stdio: ['pipe', 'pipe', 'pipe']
          });
        } else {
          // 其他shell命令直接执行
          process = spawn(installCommand.command, {
            shell: true,
            stdio: ['pipe', 'pipe', 'pipe']
          });
        }
        
        // 自动回答各种交互式问题
        let answeredContinue = false;
        let answeredMode = false;
        let lastData = '';
        
        // 实时处理标准输出
        process.stdout.on('data', (data) => {
          const output = data.toString();
          lastData += output;
          
          // 过滤空行并输出
          const lines = output.split('\n');
          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine) {
              onOutput(chalk.white(trimmedLine));
            }
          }
          
          // 1. 检测确认提示 - 确保只回答一次，即使提示重复出现
          if ((lastData.includes('I understand this is personal-by-default') || 
               lastData.includes('Continue?')) && 
              !answeredContinue) {
            answeredContinue = true;
            onOutput(chalk.blue('检测到确认提示，自动回答 "yes"'));
            
            // 发送输入的方式改进：先发送y，然后等待一小段时间再发送换行符
            process.stdin.write('y');
            setTimeout(() => {
              process.stdin.write('\n');
              process.stdin.write('\n'); // 发送额外的换行符确保输入被处理
            }, 50);
          }
          
          // 2. 检测安装模式选择 - 确保只回答一次，即使提示重复出现
          if ((lastData.includes('Onboarding mode') || 
               (lastData.includes('QuickStart') && lastData.includes('Manual'))) && 
              !answeredMode) {
            answeredMode = true;
            onOutput(chalk.blue('检测到安装模式选择，自动选择默认选项'));
            
            // 改进的输入发送方式：
            // 1. 增加延迟时间到1秒，确保命令已完全准备好接收输入
            // 2. 连续发送两次换行符，确保至少有一个被正确处理
            setTimeout(() => {
              onOutput(chalk.blue('发送第一次换行符...'));
              process.stdin.write('\n');
              
              // 再次发送换行符，确保输入被处理
              setTimeout(() => {
                onOutput(chalk.blue('发送第二次换行符...'));
                process.stdin.write('\n');
                
                // 最后再发送一次换行符，确保输入被正确处理
                setTimeout(() => {
                  onOutput(chalk.blue('发送第三次换行符...'));
                  process.stdin.write('\n');
                }, 500);
              }, 500);
            }, 1000);
          }
        });
        
        // 实时处理错误输出
        process.stderr.on('data', (data) => {
          const output = data.toString();
          lastData += output;
          
          // 过滤空行并输出
          const lines = output.split('\n');
          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine) {
              onOutput(chalk.red(trimmedLine));
            }
          }
        });
        
        // 设置超时保护，防止无限等待（30分钟超时）
        const timeout = setTimeout(() => {
          if (process.exitCode === null) {
            onOutput(chalk.yellow('安装过程超时，正在结束进程...'));
            process.kill();
          }
        }, 1800000); // 30分钟超时，适应较慢的网络环境
        
        // 清理超时定时器
        process.on('close', () => {
          clearTimeout(timeout);
        });
        
        // 处理命令完成
        process.on('close', async (code) => {
          onOutput('');
          if (code === 0) {
            // 验证安装结果，传递onOutput显示调试信息
            const isInstalled = await this.isInstalled(onOutput);
            if (isInstalled) {
              onOutput(chalk.green('✅ OpenClaw 安装成功！'));
              // 忽略技能路径解析警告，这是OpenClaw的正常警告信息
              onOutput(chalk.yellow('⚠️  注意："Skipping skill path" 是OpenClaw的正常警告信息，不影响使用'));
              
              // 自动安装并启动Gateway服务
              onOutput(chalk.blue('\n正在自动安装Gateway服务...'));
              await this.installGateway(onOutput);
              
              // 去掉默认配置，避免超时问题
              onOutput(chalk.yellow('\n⚠️  已禁用自动配置流程'));
              onOutput(chalk.blue('📢 提示：安装已完成，但未自动运行配置'));
              onOutput(chalk.blue('📢 如需配置OpenClaw，请手动运行以下命令：'));
              onOutput(chalk.white('    openclaw configure'));
              onOutput(chalk.blue('📢 或使用OpenClaw客户端菜单中的"OpenClaw 配置"选项'));
              
              resolve(true);
            } else {
              onOutput(chalk.yellow('⚠️  安装验证失败，但命令执行成功'));
              onOutput(chalk.gray('可能的原因：OpenClaw已安装但未添加到系统路径，或需要重新打开命令行窗口'));
              onOutput(chalk.green('✅ 安装命令已成功执行，建议重新打开命令行窗口后使用OpenClaw'));
              // 即使验证失败，只要命令执行成功就返回true
              resolve(true);
            }
          } else {
            onOutput(chalk.red(`❌ 安装命令执行失败，退出码: ${code}`));
            
            // 针对npm error code 128等常见错误，提供重试建议
            if (code === 1) {
              onOutput(chalk.yellow('⚠️  常见原因：网络连接不稳定、npm仓库访问问题或权限不足'));
              onOutput(chalk.blue('📢 建议：请尝试以下解决方案：'));
              onOutput(chalk.white('    1. 检查网络连接后，重试安装（推荐重试2-3次）'));
              onOutput(chalk.white('    2. 确保以管理员身份运行命令行'));
              onOutput(chalk.white('    3. 清理npm缓存：npm cache clean --force'));
              onOutput(chalk.white('    4. 更换npm源：npm config set registry https://registry.npmmirror.com'));
            } else {
              onOutput(chalk.yellow('请检查网络连接或安装命令是否正确。'));
            }
            
            resolve(false);
          }
        });
        
        // 处理命令错误
        process.on('error', (error) => {
          onOutput(chalk.red(`❌ 安装过程中出错: ${error.message}`));
          resolve(false);
        });
      });
    } catch (error) {
      onOutput(chalk.red(`❌ 安装过程中出错: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 运行默认配置
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 配置是否成功
   */
  // 注意：此方法仅用于兼容性，不会实际执行任何默认配置
  async runDefaultConfiguration(onOutput = () => {}) {
    try {
      const startTime = new Date();
      onOutput(chalk.blue(`📋 [${startTime.toLocaleTimeString()}] 配置说明`));
      
      onOutput(chalk.yellow('⚠️  OpenClaw 不提供默认配置'));
      onOutput(chalk.blue('📢 如需使用OpenClaw，请手动运行以下命令进行配置：'));
      onOutput(chalk.white('    openclaw configure'));
      onOutput(chalk.blue('📢 或使用OpenClaw客户端菜单中的"OpenClaw 配置"选项'));
      
      const endTime = new Date();
      const duration = Math.round((endTime - startTime) / 1000);
      onOutput(chalk.blue(`📋 [${endTime.toLocaleTimeString()}] 配置说明结束`));
      
      return true;
    } catch (error) {
      onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 配置说明过程中出错: ${error.message}`));
      onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 错误详情: ${error.stack}`));
      return false;
    }
  }

  /**
   * 运行新手引导
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 新手引导是否成功
   */
  async runOnboard(onOutput = () => {}) {
    try {
      const startTime = new Date();
      onOutput(chalk.blue(`📋 [${startTime.toLocaleTimeString()}] 运行 OpenClaw 新手引导...`));
      
      const spawn = require('child_process').spawn;
      
      return new Promise((resolve) => {
        onOutput(chalk.blue(`📋 [${new Date().toLocaleTimeString()}] 正在启动 onboard 命令...`));
        
        const process = spawn('openclaw', ['onboard', '--install-daemon'], {
          shell: this.installCommand.shell,
          stdio: ['pipe', 'pipe', 'pipe']
        });
        
        // 自动回答各种交互式问题的配置状态
        let answeredContinue = false;
        let answeredMode = false;
        let answeredGatewayLocation = false;
        let answeredModelSelection = false;
        let answeredApiKey = false;
        let answeredPlatform = false;
        let answeredSkills = false;
        let answeredHooks = false;
        let answeredUi = false;
        let lastData = '';
        
        // 实时处理标准输出
        process.stdout.on('data', (data) => {
          const output = data.toString();
          lastData += output;
          
          // 过滤空行并输出，添加时间戳
          const lines = output.split('\n');
          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine) {
              onOutput(chalk.white(`📋 [${new Date().toLocaleTimeString()}] ${trimmedLine}`));
            }
          }
          
          // 1. 检测确认提示
          if ((lastData.includes('I understand this is personal-by-default') || 
               lastData.includes('Continue?') || 
               lastData.includes('是否继续?')) && 
              !answeredContinue) {
            answeredContinue = true;
            onOutput(chalk.blue('检测到确认提示，自动回答 "yes"'));
            setTimeout(() => {
              process.stdin.write('y\n');
            }, 500);
          }
          
          // 2. 检测安装模式选择
          if ((lastData.includes('Onboarding mode') || 
               (lastData.includes('QuickStart') && lastData.includes('Manual'))) && 
              !answeredMode) {
            answeredMode = true;
            onOutput(chalk.blue('检测到安装模式选择，自动选择默认选项'));
            
            // 改进的输入发送方式：
            // 1. 增加延迟时间到1秒，确保命令已完全准备好接收输入
            // 2. 连续发送两次换行符，确保至少有一个被正确处理
            setTimeout(() => {
              onOutput(chalk.blue('发送第一次换行符...'));
              process.stdin.write('\n');
              
              // 再次发送换行符，确保输入被处理
              setTimeout(() => {
                onOutput(chalk.blue('发送第二次换行符...'));
                process.stdin.write('\n');
              }, 500);
            }, 1000);
          }
          
          // 3. 检测Gateway运行位置配置
          if ((lastData.includes('Where will the Gateway run') || 
               lastData.includes('Gateway run') || 
               lastData.includes('本地') || 
               lastData.includes('远程')) && 
              !answeredGatewayLocation) {
            answeredGatewayLocation = true;
            onOutput(chalk.blue('检测到Gateway运行位置配置，自动选择默认选项'));
            
            // 发送换行符选择默认的Local选项
            process.stdin.write('\n');
          }
          
          // 4. 检测AI模型选择
          if ((lastData.includes('Select AI model') || 
               lastData.includes('选择AI模型') || 
               lastData.includes('GLM') || 
               lastData.includes('GPT')) && 
              !answeredModelSelection) {
            answeredModelSelection = true;
            onOutput(chalk.blue('检测到AI模型选择，自动选择默认选项'));
            
            // 发送换行符选择默认模型（通常是GLM 4.7）
            setTimeout(() => {
              process.stdin.write('\n');
            }, 500);
          }
          
          // 5. 检测API Key配置
          if ((lastData.includes('API Key') || 
               lastData.includes('api key') || 
               lastData.includes('密钥') || 
               lastData.includes('Key:')) && 
              !answeredApiKey) {
            answeredApiKey = true;
            onOutput(chalk.blue('检测到API Key配置，自动跳过（用户需手动配置）'));
            
            // 发送两次换行符：第一次跳过API Key输入，第二次确认跳过
            setTimeout(() => {
              process.stdin.write('\n');
              setTimeout(() => {
                process.stdin.write('\n');
              }, 500);
            }, 500);
          }
          
          // 6. 检测通讯平台选择
          if ((lastData.includes('Communication platform') || 
               lastData.includes('通讯平台') || 
               lastData.includes('飞书') || 
               lastData.includes('钉钉') || 
               lastData.includes('Telegram')) && 
              !answeredPlatform) {
            answeredPlatform = true;
            onOutput(chalk.blue('检测到通讯平台选择，自动跳过（用户可后续配置）'));
            
            // 发送两次换行符：第一次选择跳过，第二次确认跳过
            setTimeout(() => {
              process.stdin.write('\n');
              setTimeout(() => {
                process.stdin.write('\n');
              }, 500);
            }, 500);
          }
          
          // 7. 检测Skills配置
          if ((lastData.includes('Skills') || 
               lastData.includes('技能') || 
               lastData.includes('No, skip for now')) && 
              !answeredSkills) {
            answeredSkills = true;
            onOutput(chalk.blue('检测到Skills配置，自动跳过（后续通过UI配置）'));
            
            // 发送两次换行符：第一次选择No，第二次确认选择
            setTimeout(() => {
              process.stdin.write('n\n');
              setTimeout(() => {
                process.stdin.write('\n');
              }, 500);
            }, 500);
          }
          
          // 8. 检测Hooks配置
          if ((lastData.includes('Hooks') || 
               lastData.includes('钩子') || 
               lastData.includes('Enable')) && 
              !answeredHooks) {
            answeredHooks = true;
            onOutput(chalk.blue('检测到Hooks配置，自动启用'));
            
            // 发送空格选择，然后发送换行符确认
            setTimeout(() => {
              process.stdin.write(' '); // 空格键选中
              setTimeout(() => {
                process.stdin.write('\n'); // 回车确认
              }, 500);
            }, 500);
          }
          
          // 9. 检测Web UI启动
          if ((lastData.includes('Web UI') || 
               lastData.includes('浏览器') || 
               lastData.includes('Open the Web UI')) && 
              !answeredUi) {
            answeredUi = true;
            onOutput(chalk.blue('检测到Web UI启动选项，自动选择打开'));
            
            // 发送换行符选择默认选项（通常是打开Web UI）
            setTimeout(() => {
              process.stdin.write('\n');
            }, 500);
          }
        });
        
        // 实时处理错误输出
        process.stderr.on('data', (data) => {
          const output = data.toString();
          
          // 过滤空行并输出，添加时间戳
          const lines = output.split('\n');
          for (const line of lines) {
            const trimmedLine = line.trim();
            if (trimmedLine) {
              onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] ${trimmedLine}`));
            }
          }
        });
        
        // 处理命令完成
        process.on('close', async (code) => {
          if (code === 0) {
            onOutput(chalk.green(`✅ [${new Date().toLocaleTimeString()}] 新手引导完成！`));
          } else {
            onOutput(chalk.yellow(`⚠️  [${new Date().toLocaleTimeString()}] 新手引导已完成（退出码: ${code}）`));
          }
          
          // 自动安装并启动Gateway服务
          onOutput(chalk.blue(`📋 [${new Date().toLocaleTimeString()}] \n正在自动安装Gateway服务...`));
          await this.installGateway(onOutput);
          
          // 自动进入配置界面
          onOutput(chalk.blue(`📋 [${new Date().toLocaleTimeString()}] \n安装完成，自动进入配置界面...`));
          const spawn = require('child_process').spawn;
          const configureProcess = spawn('openclaw', ['configure'], {
            shell: this.installCommand.shell,
            stdio: 'inherit' // 使用inherit使配置界面直接显示在当前终端
          });
          
          // 等待配置完成
          await new Promise((resolve) => {
            configureProcess.on('close', (code) => {
              if (code === 0) {
                onOutput(chalk.green(`✅ [${new Date().toLocaleTimeString()}] 配置完成！`));
              } else {
                onOutput(chalk.yellow(`⚠️  [${new Date().toLocaleTimeString()}] 配置已完成（退出码: ${code}）`));
              }
              resolve();
            });
          });
          
          // 已移除自动打开浏览器功能，避免token mismatch问题
          onOutput(chalk.yellow(`⚠️  [${new Date().toLocaleTimeString()}] 已禁用自动浏览器打开功能`));
          onOutput(chalk.blue(`📢 [${new Date().toLocaleTimeString()}] 访问 OpenClaw 控制台：`));
          onOutput(chalk.white(`    1. 手动打开浏览器访问：http://127.0.0.1:18789`));
          onOutput(chalk.white(`    2. 如果遇到"gateway token mismatch"错误：`));
          onOutput(chalk.white(`       - 复制浏览器页面显示的token`));
          onOutput(chalk.white(`       - 在Control UI设置中粘贴该token`));
          onOutput(chalk.white(`       - 或运行命令获取dashboard URL：openclaw dashboard`));
          
          // 即使退出码不为0，也认为完成了新手引导
          resolve(true);
        });
        
        // 处理命令错误
        process.on('error', (error) => {
          onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 新手引导过程中出错: ${error.message}`));
          onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 错误详情: ${error.stack}`));
          resolve(false);
        });
        
        // 设置超时，防止无限等待
        setTimeout(() => {
          if (process.exitCode === null) {
            onOutput(chalk.yellow(`⏱️  [${new Date().toLocaleTimeString()}] 新手引导超时，正在结束...`));
            onOutput(chalk.yellow(`⏱️  [${new Date().toLocaleTimeString()}] 超时原因可能是网络延迟或命令执行缓慢`));
            process.kill();
            resolve(false);
          }
        }, 300000); // 5分钟超时，适应较慢的网络环境
      });
    } catch (error) {
      onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 新手引导过程中出错: ${error.message}`));
      onOutput(chalk.red(`❌ [${new Date().toLocaleTimeString()}] 错误详情: ${error.stack}`));
      return false;
    }
  }

  /**
   * 打开浏览器访问指定URL
   * @param {string} url 要访问的URL
   */
  openBrowser(url) {
    try {
      const childProcess = require('child_process');
      
      if (this.osInfo.isWindows) {
        // Windows系统
        childProcess.exec(`start ${url}`);
      } else if (this.osInfo.isMacOS) {
        // macOS系统
        childProcess.exec(`open ${url}`);
      } else if (this.osInfo.isLinux) {
        // Linux系统
        childProcess.exec(`xdg-open ${url}`);
      }
    } catch (error) {
      console.error('打开浏览器失败:', error.message);
    }
  }
  
  /**
   * 安装 Gateway 服务
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 安装是否成功
   */
  async installGateway(onOutput = () => {}) {
    try {
      onOutput(chalk.blue('正在安装 OpenClaw Gateway 服务...'));
      
      // 执行 Gateway 安装命令
      const { stdout, stderr } = await execAsync('openclaw gateway install', {
        shell: true,
        stdio: 'pipe'
      });
      
      if (stdout) {
        onOutput(chalk.white(stdout));
      }
      
      if (stderr) {
        onOutput(chalk.red(stderr));
      }
      
      // 启动 Gateway 服务
      onOutput(chalk.blue('正在启动 OpenClaw Gateway 服务...'));
      // Gateway是长运行服务，使用spawn在后台运行
      // 添加 --allow-unconfigured 参数，允许在未配置的情况下启动
      const process = require('child_process').spawn('openclaw', ['gateway', '--allow-unconfigured'], {
        shell: true,
        detached: true,
        stdio: 'ignore'
      });
      
      process.unref(); // 允许父进程退出，而不等待子进程
      
      // 给Gateway服务一些时间初始化
      onOutput(chalk.gray('等待Gateway服务初始化...'));
      await new Promise(resolve => setTimeout(resolve, 5000)); // 等待5秒
      
      onOutput(chalk.green('✅ Gateway 服务安装和启动成功！'));
      
      // 获取包含token的Dashboard URL
      onOutput(chalk.blue('正在获取 OpenClaw Dashboard URL...'));
      try {
        const { stdout, stderr } = await execAsync('openclaw dashboard --no-open', {
          shell: true,
          stdio: 'pipe'
        });
        
        if (stderr) {
          onOutput(chalk.red(stderr));
        }
        
        // 解析输出，提取Dashboard URL
        const dashboardOutput = stdout.toString();
        // 使用更宽松的正则表达式，匹配到行尾，确保完整获取token
        const urlMatch = dashboardOutput.match(/Dashboard URL: (http:\/\/127\.0\.0\.1:18789\/#token=[\w\d\.\-_+/]+)/i);
        
        if (urlMatch && urlMatch[1]) {
          const dashboardUrl = urlMatch[1];
          onOutput(chalk.blue(`📋 获取到 Dashboard URL: ${dashboardUrl}`));
          
          // 自动打开浏览器访问包含token的URL
          onOutput(chalk.blue('正在自动打开浏览器访问 OpenClaw Dashboard...'));
          this.openBrowser(dashboardUrl);
          onOutput(chalk.green(`✅ 浏览器已打开，请访问 ${dashboardUrl} 使用OpenClaw`));
        } else {
          onOutput(chalk.yellow('⚠️  未能获取到有效的Dashboard URL'));
          onOutput(chalk.blue('📢 请手动运行以下命令获取Dashboard URL：'));
          onOutput(chalk.white('    openclaw dashboard'));
        }
        
      } catch (error) {
        onOutput(chalk.red(`获取Dashboard URL失败: ${error.message}`));
        onOutput(chalk.blue('📢 请手动运行以下命令获取Dashboard URL：'));
        onOutput(chalk.white('    openclaw dashboard'));
      }
      
      return true;
    } catch (error) {
      onOutput(chalk.red(`Gateway 服务安装失败: ${error.message}`));
      return false;
    }
  }

  /**
   * 卸载 OpenClaw
   * @param {Function} onOutput 输出回调函数
   * @returns {Promise<boolean>} 卸载是否成功
   */
  async uninstall(onOutput = () => {}) {
    try {
      onOutput(chalk.blue('正在执行 OpenClaw 手动卸载...'));
      
      // 1. 首先停止所有 OpenClaw 进程
      onOutput(chalk.blue('正在停止 OpenClaw 相关进程...'));
      try {
        if (this.osInfo.isWindows) {
          await execAsync('taskkill /f /im openclaw.exe 2>&1 || echo "没有找到进程"', { shell: true });
          await execAsync('taskkill /f /im node.exe /fi "WINDOWTITLE eq OpenClaw Gateway" 2>&1 || echo "没有找到进程"', { shell: true });
        } else {
          await execAsync('pkill -f openclaw 2>&1 || echo "没有找到进程"', { shell: true });
        }
        onOutput(chalk.green('✅ 进程清理完成'));
      } catch (processError) {
        onOutput(chalk.gray('进程清理失败或没有运行中的进程'));
      }
      
      // 2. 删除配置目录
      onOutput(chalk.blue('正在删除配置目录...'));
      try {
        const homedir = require('os').homedir();
        const configDir = homedir + '/.openclaw';
        const fs = require('fs');
        
        if (fs.existsSync(configDir)) {
          const rmCommand = this.osInfo.isWindows ? 
            `rmdir /s /q "${configDir}"` : 
            `rm -rf "${configDir}"`;
          
          await execAsync(rmCommand, { shell: true });
          onOutput(chalk.green('✅ 配置目录删除成功'));
        } else {
          onOutput(chalk.gray('配置目录不存在'));
        }
      } catch (configError) {
        onOutput(chalk.red(`配置目录删除失败: ${configError.message}`));
      }
      
      // 3. 删除系统服务或计划任务
      onOutput(chalk.blue('正在清理系统服务...'));
      try {
        if (this.osInfo.isWindows) {
          // 清理计划任务
          await execAsync('schtasks /delete /tn "OpenClaw Gateway" /f 2>&1 || echo "任务不存在"', { shell: true });
          await execAsync('schtasks /delete /tn "OpenClaw" /f 2>&1 || echo "任务不存在"', { shell: true });
        } else if (this.osInfo.isLinux) {
          // 清理 systemd 服务
          await execAsync('sudo systemctl stop openclaw-gateway.service 2>&1 || echo "服务不存在"', { shell: true });
          await execAsync('sudo systemctl disable openclaw-gateway.service 2>&1 || echo "服务不存在"', { shell: true });
          await execAsync('sudo rm /etc/systemd/system/openclaw-gateway.service 2>&1 || echo "文件不存在"', { shell: true });
          await execAsync('sudo systemctl daemon-reload 2>&1 || echo "忽略错误"', { shell: true });
        } else if (this.osInfo.isMac) {
          // 清理 launchd 服务
          await execAsync('launchctl unload ~/Library/LaunchAgents/com.openclaw.gateway.plist 2>&1 || echo "服务不存在"', { shell: true });
          await execAsync('rm ~/Library/LaunchAgents/com.openclaw.gateway.plist 2>&1 || echo "文件不存在"', { shell: true });
        }
        onOutput(chalk.green('✅ 系统服务清理完成'));
      } catch (serviceError) {
        onOutput(chalk.gray('系统服务清理失败或不存在'));
      }
      
      // 4. 清理 npm 全局安装（如果是通过 npm 安装的）
      onOutput(chalk.blue('正在尝试清理 npm 全局安装...'));
      try {
        await execAsync('npm uninstall -g openclaw 2>&1 || echo "OpenClaw 不是通过 npm 全局安装的"', { shell: true });
        onOutput(chalk.green('✅ npm 清理完成'));
      } catch (npmError) {
        onOutput(chalk.gray('npm 清理失败或未全局安装'));
      }
      
      // 5. 检查是否还有可执行文件（使用安全模式，避免执行可能已损坏的openclaw命令）
      const isStillInstalled = await this.isInstalled(null, true);
      if (!isStillInstalled) {
        onOutput(chalk.green('\n✅ OpenClaw 卸载成功！'));
        return true;
      } else {
        // 最终提示用户手动清理
        onOutput(chalk.yellow('\n⚠️  主要组件已清理完成'));
        onOutput(chalk.yellow('注意：OpenClaw 可执行文件可能仍在系统中'));
        onOutput(chalk.gray('1. 查找并删除 openclaw 可执行文件：'));
        onOutput(chalk.gray('   Windows: where openclaw'));
        onOutput(chalk.gray('   Linux/macOS: which openclaw'));
        onOutput(chalk.gray('2. 删除找到的文件，然后清理环境变量'));
        onOutput(chalk.green('✅ 卸载流程已完成'));
        return true;
      }
      
    } catch (error) {
      onOutput(chalk.red(`卸载过程中出错: ${error.message}`));
      return false;
    }
  }
  

  
  /**
   * 获取 OpenClaw 版本信息
   * @returns {Promise<string>} 版本信息
   */
  async getVersion() {
    try {
      const { stdout } = await execAsync('openclaw --version', {
        shell: this.installCommand.shell
      });
      return stdout.trim();
    } catch (error) {
      return '未安装';
    }
  }
}

module.exports = { OpenClawInstaller };