const { exec } = require('child_process');
const { promisify } = require('util');
const inquirer = require('inquirer');
const chalk = require('chalk');
const { OSDetector } = require('../utils/os-detector.js');

const execAsync = promisify(exec);

/**
 * 大模型配置引导器
 */
class ModelConfigurator {
  constructor() {
    this.osInfo = OSDetector.getOSInfo();
    this.shell = this.osInfo.isWindows ? 'powershell' : 'bash';
  }
  
  /**
   * 可用的模型提供商列表
   */
  static getAvailableProviders() {
    return [
      {
        id: 'venice',
        name: 'Venice AI',
        description: '隐私优先的推理解决方案',
        defaultModel: 'venice/claude-opus-45',
        requiresAuth: true
      },
      {
        id: 'anthropic',
        name: 'Anthropic',
        description: 'Claude 系列模型',
        defaultModel: 'anthropic/claude-opus-4-5',
        requiresAuth: true
      },
      {
        id: 'openai',
        name: 'OpenAI',
        description: 'GPT 系列模型',
        defaultModel: 'openai/gpt-5.2',
        requiresAuth: true
      },
      {
        id: 'ollama',
        name: 'Ollama',
        description: '本地模型运行',
        defaultModel: 'ollama/llama3',
        requiresAuth: false
      },
      {
        id: 'moonshot',
        name: 'Moonshot AI',
        description: 'Kimi 系列模型',
        defaultModel: 'moonshot/kimi',
        requiresAuth: true
      }
    ];
  }
  
  /**
   * 获取当前模型配置
   * @returns {Promise<Object>} 当前模型配置
   */
  async getCurrentConfig() {
    try {
      const { stdout } = await execAsync('openclaw config get agents.defaults.model', {
        shell: this.shell
      });
      
      try {
        return JSON.parse(stdout.trim());
      } catch (error) {
        return { primary: '未设置', secondary: '未设置' };
      }
    } catch (error) {
      return { primary: '未设置', secondary: '未设置' };
    }
  }
  
  /**
   * 设置默认模型
   * @param {string} provider 提供商ID
   * @param {string} model 模型名称
   * @returns {Promise<boolean>} 设置是否成功
   */
  async setDefaultModel(provider, model) {
    try {
      await execAsync(`openclaw config set agents.defaults.model.primary "${model}"`, {
        shell: this.shell
      });
      return true;
    } catch (error) {
      console.error(chalk.red(`设置模型失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 运行认证流程
   * @param {string} provider 提供商ID
   * @returns {Promise<boolean>} 认证是否成功
   */
  async authenticateProvider(provider) {
    try {
      console.log(chalk.blue(`正在认证 ${provider}...`));
      
      // 对于需要认证的提供商，运行 onboard 命令
      const { stdout, stderr } = await execAsync('openclaw onboard', {
        shell: this.shell,
        stdio: 'inherit' // 直接继承stdio，让用户与认证流程交互
      });
      
      if (stderr) {
        console.error(chalk.red(stderr));
        return false;
      }
      
      return true;
    } catch (error) {
      console.error(chalk.red(`认证失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 引导用户配置模型
   * @returns {Promise<boolean>} 配置是否成功
   */
  async configure() {
    try {
      console.log(chalk.yellow('=== OpenClaw 模型配置向导 ==='));
      
      // 显示当前配置
      const currentConfig = await this.getCurrentConfig();
      console.log(chalk.white(`当前主模型: ${currentConfig.primary}`));
      if (currentConfig.secondary) {
        console.log(chalk.white(`当前备用模型: ${currentConfig.secondary}`));
      }
      console.log('');
      
      // 选择模型提供商
      const providerChoice = await inquirer.prompt({
        type: 'list',
        name: 'provider',
        message: '请选择模型提供商:',
        choices: this.constructor.getAvailableProviders().map(provider => ({
          name: `${provider.name} - ${provider.description}`,
          value: provider
        }))
      });
      
      const selectedProvider = providerChoice.provider;
      console.log(chalk.blue(`\n您选择了: ${selectedProvider.name}`));
      
      // 认证提供商（如果需要）
      if (selectedProvider.requiresAuth) {
        const authConfirm = await inquirer.prompt({
          type: 'confirm',
          name: 'confirm',
          message: `${selectedProvider.name} 需要认证，是否继续？`,
          default: true
        });
        
        if (authConfirm.confirm) {
          const authSuccess = await this.authenticateProvider(selectedProvider.id);
          if (!authSuccess) {
            console.error(chalk.red('认证失败，无法继续配置。'));
            return false;
          }
        } else {
          console.log(chalk.yellow('已取消认证，配置终止。'));
          return false;
        }
      }
      
      // 选择模型
      const modelChoice = await inquirer.prompt({
        type: 'input',
        name: 'model',
        message: '请输入模型名称（或按回车键使用默认值）:',
        default: selectedProvider.defaultModel,
        validate: (input) => {
          if (input.trim().length === 0) {
            return '模型名称不能为空';
          }
          return true;
        }
      });
      
      const selectedModel = modelChoice.model;
      
      // 确认设置
      const confirmSetup = await inquirer.prompt({
        type: 'confirm',
        name: 'confirm',
        message: `确定要将默认模型设置为 ${selectedModel} 吗？`,
        default: true
      });
      
      if (confirmSetup.confirm) {
        const setupSuccess = await this.setDefaultModel(selectedProvider.id, selectedModel);
        if (setupSuccess) {
          console.log(chalk.green('\n✅ 模型配置成功！'));
          
          // 验证配置
          const newConfig = await this.getCurrentConfig();
          console.log(chalk.white(`\n更新后的配置:`));
          console.log(chalk.white(`主模型: ${newConfig.primary}`));
          
          return true;
        } else {
          console.error(chalk.red('\n❌ 模型配置失败。'));
          return false;
        }
      } else {
        console.log(chalk.yellow('\n已取消配置。'));
        return false;
      }
    } catch (error) {
      console.error(chalk.red(`配置过程中出错: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 验证模型配置
   * @returns {Promise<boolean>} 配置是否有效
   */
  async validateConfig() {
    try {
      const currentConfig = await this.getCurrentConfig();
      
      if (currentConfig.primary === '未设置') {
        return false;
      }
      
      // 测试模型连接
      const { stdout } = await execAsync('openclaw doctor --non-interactive', {
        shell: this.shell
      });
      
      return stdout.includes('✓') && !stdout.includes('✗');
    } catch (error) {
      return false;
    }
  }
  
  /**
   * 列出当前可用的模型
   * @returns {Promise<Array>} 可用模型列表
   */
  async listAvailableModels() {
    try {
      const { stdout } = await execAsync('openclaw config list models', {
        shell: this.shell
      });
      
      // 解析输出获取模型列表
      const lines = stdout.split('\n').filter(line => line.trim());
      return lines.map(line => line.trim());
    } catch (error) {
      console.error(chalk.red(`获取模型列表失败: ${error.message}`));
      return [];
    }
  }
}

module.exports = { ModelConfigurator };