const { exec } = require('child_process');
const { promisify } = require('util');
const inquirer = require('inquirer');
const chalk = require('chalk');
const { OSDetector } = require('../utils/os-detector.js');
const fs = require('fs');

const execAsync = promisify(exec);

/**
 * 大模型配置管理模块
 */
class ModelConfigManager {
  constructor() {
    this.osInfo = OSDetector.getOSInfo();
    this.shell = this.osInfo.isWindows ? 'powershell' : 'bash';
    this.configPath = this._getConfigPath();
  }
  
  /**
   * 获取配置文件路径
   * @returns {string} 配置文件路径
   */
  _getConfigPath() {
    if (this.osInfo.isWindows) {
      return `${process.env.USERPROFILE}\.openclaw\openclaw.json`;
    } else {
      return `${process.env.HOME}\.openclaw\openclaw.json`;
    }
  }
  
  /**
   * 读取当前配置
   * @returns {Promise<Object>} 当前配置对象
   */
  async readConfig() {
    try {
      const content = fs.readFileSync(this.configPath, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      console.error(chalk.red(`读取配置文件失败: ${error.message}`));
      return null;
    }
  }
  
  /**
   * 保存配置
   * @param {Object} config 配置对象
   * @returns {Promise<boolean>} 保存是否成功
   */
  async saveConfig(config) {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
      return true;
    } catch (error) {
      console.error(chalk.red(`保存配置文件失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 获取当前模型配置
   * @returns {Promise<Object>} 当前模型配置
   */
  async getModelConfig() {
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
   * 设置主模型
   * @param {string} model 模型名称
   * @returns {Promise<boolean>} 设置是否成功
   */
  async setPrimaryModel(model) {
    try {
      await execAsync(`openclaw config set agents.defaults.model.primary "${model}"`, {
        shell: this.shell
      });
      return true;
    } catch (error) {
      console.error(chalk.red(`设置主模型失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 设置备用模型
   * @param {string} model 模型名称
   * @returns {Promise<boolean>} 设置是否成功
   */
  async setSecondaryModel(model) {
    try {
      await execAsync(`openclaw config set agents.defaults.model.secondary "${model}"`, {
        shell: this.shell
      });
      return true;
    } catch (error) {
      console.error(chalk.red(`设置备用模型失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 设置模型参数
   * @param {Object} params 模型参数
   * @returns {Promise<boolean>} 设置是否成功
   */
  async setModelParams(params) {
    try {
      for (const [key, value] of Object.entries(params)) {
        await execAsync(`openclaw config set agents.defaults.model.params.${key} ${value}`, {
          shell: this.shell
        });
      }
      return true;
    } catch (error) {
      console.error(chalk.red(`设置模型参数失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 获取可用模型列表
   * @returns {Promise<Array>} 可用模型列表
   */
  async getAvailableModels() {
    // 实际实现应从 OpenClaw 获取可用模型
    // 这里使用模拟数据
    return [
      'venice/claude-opus-45',
      'venice/llama-3.3-70b',
      'anthropic/claude-opus-4-5',
      'anthropic/claude-3-5-sonnet-20240620',
      'openai/gpt-5.2',
      'openai/gpt-4o',
      'ollama/llama3',
      'ollama/mistral',
      'moonshot/kimi',
      'moonshot/kimi-coding'
    ];
  }
  
  /**
   * 测试模型连接
   * @param {string} model 模型名称
   * @returns {Promise<boolean>} 连接是否成功
   */
  async testModelConnection(model) {
    try {
      console.log(chalk.blue(`正在测试模型连接: ${model}...`));
      
      // 临时设置模型并测试
      const originalConfig = await this.getModelConfig();
      await this.setPrimaryModel(model);
      
      const { stdout } = await execAsync('openclaw doctor --non-interactive', {
        shell: this.shell
      });
      
      // 恢复原始配置
      if (originalConfig.primary) {
        await this.setPrimaryModel(originalConfig.primary);
      }
      
      const success = stdout.includes('✓') && !stdout.includes('✗');
      
      if (success) {
        console.log(chalk.green(`✅ 模型 ${model} 连接成功！`));
      } else {
        console.log(chalk.red(`❌ 模型 ${model} 连接失败！`));
        console.log(chalk.white(stdout));
      }
      
      return success;
    } catch (error) {
      console.error(chalk.red(`测试模型连接失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 导出模型配置
   * @param {string} filePath 导出文件路径
   * @returns {Promise<boolean>} 导出是否成功
   */
  async exportConfig(filePath) {
    try {
      const config = await this.readConfig();
      if (!config) {
        return false;
      }
      
      const modelConfig = {
        model: config.agents?.defaults?.model || {},
        tools: config.tools || {},
        createdAt: new Date().toISOString()
      };
      
      fs.writeFileSync(filePath, JSON.stringify(modelConfig, null, 2));
      console.log(chalk.green(`✅ 配置已导出到: ${filePath}`));
      return true;
    } catch (error) {
      console.error(chalk.red(`导出配置失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 导入模型配置
   * @param {string} filePath 导入文件路径
   * @returns {Promise<boolean>} 导入是否成功
   */
  async importConfig(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const importedConfig = JSON.parse(content);
      
      const currentConfig = await this.readConfig();
      if (!currentConfig) {
        return false;
      }
      
      // 更新模型配置
      if (!currentConfig.agents) {
        currentConfig.agents = {};
      }
      if (!currentConfig.agents.defaults) {
        currentConfig.agents.defaults = {};
      }
      
      currentConfig.agents.defaults.model = importedConfig.model;
      
      // 更新工具配置（如果有）
      if (importedConfig.tools) {
        currentConfig.tools = importedConfig.tools;
      }
      
      const saved = await this.saveConfig(currentConfig);
      
      if (saved) {
        console.log(chalk.green(`✅ 配置已从 ${filePath} 导入`));
        return true;
      } else {
        return false;
      }
    } catch (error) {
      console.error(chalk.red(`导入配置失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 交互式配置界面
   */
  async interactiveConfig() {
    console.log(chalk.yellow('=== 模型配置管理中心 ==='));
    
    while (true) {
      const choice = await inquirer.prompt({
        type: 'list',
        name: 'action',
        message: '请选择操作:',
        choices: [
          { name: '查看当前模型配置', value: 'view' },
          { name: '设置主模型', value: 'set-primary' },
          { name: '设置备用模型', value: 'set-secondary' },
          { name: '配置模型参数', value: 'set-params' },
          { name: '测试模型连接', value: 'test' },
          { name: '导出配置', value: 'export' },
          { name: '导入配置', value: 'import' },
          { name: '返回主菜单', value: 'exit' }
        ]
      });
      
      switch (choice.action) {
        case 'view':
          await this._viewConfig();
          break;
        case 'set-primary':
          await this._setPrimaryModel();
          break;
        case 'set-secondary':
          await this._setSecondaryModel();
          break;
        case 'set-params':
          await this._setParams();
          break;
        case 'test':
          await this._testModel();
          break;
        case 'export':
          await this._exportConfig();
          break;
        case 'import':
          await this._importConfig();
          break;
        case 'exit':
          console.log(chalk.green('退出模型配置管理中心'));
          return;
      }
      
      console.log('');
    }
  }
  
  /**
   * 查看当前配置
   */
  async _viewConfig() {
    const config = await this.getModelConfig();
    
    console.log(chalk.green('=== 当前模型配置 ==='));
    console.log(chalk.white(`主模型: ${config.primary}`));
    console.log(chalk.white(`备用模型: ${config.secondary || '未设置'}`));
    
    // 获取模型参数
    try {
      const { stdout } = await execAsync('openclaw config get agents.defaults.model.params', {
        shell: this.shell
      });
      
      if (stdout.trim() !== 'null') {
        try {
          const params = JSON.parse(stdout.trim());
          console.log(chalk.white('模型参数:'));
          for (const [key, value] of Object.entries(params)) {
            console.log(chalk.white(`  ${key}: ${value}`));
          }
        } catch (error) {
          console.log(chalk.white(`模型参数: ${stdout.trim()}`));
        }
      }
    } catch (error) {
      // 参数不存在
    }
  }
  
  /**
   * 设置主模型交互
   */
  async _setPrimaryModel() {
    const models = await this.getAvailableModels();
    
    const { model } = await inquirer.prompt({
      type: 'list',
      name: 'model',
      message: '请选择主模型:',
      choices: models
    });
    
    const success = await this.setPrimaryModel(model);
    
    if (success) {
      console.log(chalk.green(`✅ 主模型已设置为: ${model}`));
    }
  }
  
  /**
   * 设置备用模型交互
   */
  async _setSecondaryModel() {
    const models = await this.getAvailableModels();
    
    const { model } = await inquirer.prompt({
      type: 'list',
      name: 'model',
      message: '请选择备用模型:',
      choices: [...models, '未设置']
    });
    
    if (model === '未设置') {
      await this.setSecondaryModel('');
      console.log(chalk.green('✅ 已清除备用模型设置'));
    } else {
      const success = await this.setSecondaryModel(model);
      
      if (success) {
        console.log(chalk.green(`✅ 备用模型已设置为: ${model}`));
      }
    }
  }
  
  /**
   * 设置模型参数交互
   */
  async _setParams() {
    const params = await inquirer.prompt([
      {
        type: 'input',
        name: 'temperature',
        message: '设置温度参数 (0-2):',
        default: '0.7',
        validate: (input) => {
          const num = parseFloat(input);
          return !isNaN(num) && num >= 0 && num <= 2;
        }
      },
      {
        type: 'input',
        name: 'maxTokens',
        message: '设置最大令牌数:',
        default: '4096',
        validate: (input) => {
          const num = parseInt(input);
          return !isNaN(num) && num > 0;
        }
      },
      {
        type: 'input',
        name: 'topP',
        message: '设置 top_p 参数 (0-1):',
        default: '0.9',
        validate: (input) => {
          const num = parseFloat(input);
          return !isNaN(num) && num >= 0 && num <= 1;
        }
      }
    ]);
    
    // 转换为数字类型
    const numericParams = {
      temperature: parseFloat(params.temperature),
      maxTokens: parseInt(params.maxTokens),
      topP: parseFloat(params.topP)
    };
    
    const success = await this.setModelParams(numericParams);
    
    if (success) {
      console.log(chalk.green('✅ 模型参数已更新'));
    }
  }
  
  /**
   * 测试模型连接交互
   */
  async _testModel() {
    const models = await this.getAvailableModels();
    
    const { model } = await inquirer.prompt({
      type: 'list',
      name: 'model',
      message: '请选择要测试的模型:',
      choices: models
    });
    
    await this.testModelConnection(model);
  }
  
  /**
   * 导出配置交互
   */
  async _exportConfig() {
    const { filePath } = await inquirer.prompt({
      type: 'input',
      name: 'filePath',
      message: '请输入导出文件路径:',
      default: `${process.cwd()}/model-config.json`
    });
    
    await this.exportConfig(filePath);
  }
  
  /**
   * 导入配置交互
   */
  async _importConfig() {
    const { filePath } = await inquirer.prompt({
      type: 'input',
      name: 'filePath',
      message: '请输入导入文件路径:'
    });
    
    await this.importConfig(filePath);
  }
}

module.exports = { ModelConfigManager };