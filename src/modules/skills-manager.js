const { exec } = require('child_process');
const { promisify } = require('util');
const inquirer = require('inquirer');
const chalk = require('chalk');
const { OSDetector } = require('../utils/os-detector.js');

const execAsync = promisify(exec);

/**
 * Skills 管理模块
 */
class SkillsManager {
  constructor() {
    this.osInfo = OSDetector.getOSInfo();
    this.shell = this.osInfo.isWindows ? 'powershell' : 'bash';
  }
  
  /**
   * 列出所有已安装的 skills
   * @returns {Promise<Array>} 已安装的 skills 列表
   */
  async listInstalled() {
    try {
      const { stdout } = await execAsync('openclaw plugin list', {
        shell: this.shell
      });
      
      // 解析输出
      const lines = stdout.split('\n').filter(line => line.trim());
      const skills = [];
      
      for (const line of lines) {
        if (line.includes('Plugin:')) {
          const parts = line.split(':').map(p => p.trim());
          const name = parts[1];
          skills.push({ name, status: 'installed' });
        }
      }
      
      return skills;
    } catch (error) {
      console.error(chalk.red(`获取技能列表失败: ${error.message}`));
      return [];
    }
  }
  
  /**
   * 安装 skill
   * @param {string} name skill 名称
   * @returns {Promise<boolean>} 安装是否成功
   */
  async install(name) {
    try {
      console.log(chalk.blue(`正在安装 skill: ${name}...`));
      
      const { stdout, stderr } = await execAsync(`openclaw plugin install ${name}`, {
        shell: this.shell,
        stdio: 'pipe'
      });
      
      if (stdout) {
        console.log(chalk.white(stdout));
      }
      
      if (stderr) {
        console.log(chalk.red(stderr));
      }
      
      console.log(chalk.green(`✅ Skill ${name} 安装成功！`));
      return true;
    } catch (error) {
      console.error(chalk.red(`❌ 安装失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 卸载 skill
   * @param {string} name skill 名称
   * @returns {Promise<boolean>} 卸载是否成功
   */
  async uninstall(name) {
    try {
      console.log(chalk.blue(`正在卸载 skill: ${name}...`));
      
      const { stdout, stderr } = await execAsync(`openclaw plugin uninstall ${name}`, {
        shell: this.shell,
        stdio: 'pipe'
      });
      
      if (stdout) {
        console.log(chalk.white(stdout));
      }
      
      if (stderr) {
        console.log(chalk.red(stderr));
      }
      
      console.log(chalk.green(`✅ Skill ${name} 卸载成功！`));
      return true;
    } catch (error) {
      console.error(chalk.red(`❌ 卸载失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 更新 skill
   * @param {string} name skill 名称，不指定则更新所有
   * @returns {Promise<boolean>} 更新是否成功
   */
  async update(name = '') {
    try {
      let command;
      if (name) {
        console.log(chalk.blue(`正在更新 skill: ${name}...`));
        command = `openclaw plugin update ${name}`;
      } else {
        console.log(chalk.blue('正在更新所有 skills...'));
        command = 'openclaw plugin update';
      }
      
      const { stdout, stderr } = await execAsync(command, {
        shell: this.shell,
        stdio: 'pipe'
      });
      
      if (stdout) {
        console.log(chalk.white(stdout));
      }
      
      if (stderr) {
        console.log(chalk.red(stderr));
      }
      
      console.log(chalk.green('✅ 更新完成！'));
      return true;
    } catch (error) {
      console.error(chalk.red(`❌ 更新失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 启用 skill
   * @param {string} name skill 名称
   * @returns {Promise<boolean>} 启用是否成功
   */
  async enable(name) {
    try {
      console.log(chalk.blue(`正在启用 skill: ${name}...`));
      
      // 检查是否已安装
      const installed = await this.listInstalled();
      const isInstalled = installed.some(skill => skill.name === name);
      
      if (!isInstalled) {
        console.log(chalk.yellow(`❌ Skill ${name} 未安装`));
        return false;
      }
      
      // 启用 skill
      const { stdout, stderr } = await execAsync(`openclaw config set plugins.${name}.enabled true`, {
        shell: this.shell
      });
      
      if (stderr) {
        console.log(chalk.red(stderr));
      }
      
      console.log(chalk.green(`✅ Skill ${name} 已启用！`));
      return true;
    } catch (error) {
      console.error(chalk.red(`❌ 启用失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 禁用 skill
   * @param {string} name skill 名称
   * @returns {Promise<boolean>} 禁用是否成功
   */
  async disable(name) {
    try {
      console.log(chalk.blue(`正在禁用 skill: ${name}...`));
      
      // 检查是否已安装
      const installed = await this.listInstalled();
      const isInstalled = installed.some(skill => skill.name === name);
      
      if (!isInstalled) {
        console.log(chalk.yellow(`❌ Skill ${name} 未安装`));
        return false;
      }
      
      // 禁用 skill
      const { stdout, stderr } = await execAsync(`openclaw config set plugins.${name}.enabled false`, {
        shell: this.shell
      });
      
      if (stderr) {
        console.log(chalk.red(stderr));
      }
      
      console.log(chalk.green(`✅ Skill ${name} 已禁用！`));
      return true;
    } catch (error) {
      console.error(chalk.red(`❌ 禁用失败: ${error.message}`));
      return false;
    }
  }
  
  /**
   * 获取 skill 的详细信息
   * @param {string} name skill 名称
   * @returns {Promise<Object>} skill 详细信息
   */
  async getDetails(name) {
    try {
      const { stdout } = await execAsync(`openclaw plugin info ${name}`, {
        shell: this.shell
      });
      
      // 解析详细信息
      const info = {
        name,
        version: '未知',
        description: '无描述',
        author: '未知',
        enabled: false
      };
      
      const lines = stdout.split('\n').filter(line => line.trim());
      for (const line of lines) {
        if (line.includes('Version:')) {
          info.version = line.split(':').slice(1).join(':').trim();
        } else if (line.includes('Description:')) {
          info.description = line.split(':').slice(1).join(':').trim();
        } else if (line.includes('Author:')) {
          info.author = line.split(':').slice(1).join(':').trim();
        } else if (line.includes('Enabled:')) {
          info.enabled = line.split(':')[1].trim().toLowerCase() === 'true';
        }
      }
      
      // 检查是否启用
      try {
        const { stdout: enabledOutput } = await execAsync(`openclaw config get plugins.${name}.enabled`, {
          shell: this.shell
        });
        info.enabled = enabledOutput.trim().toLowerCase() === 'true';
      } catch (error) {
        // 配置可能不存在，默认禁用
      }
      
      return info;
    } catch (error) {
      console.error(chalk.red(`❌ 获取技能详情失败: ${error.message}`));
      return null;
    }
  }
  
  /**
   * 搜索可用的 skills
   * @param {string} query 搜索关键词
   * @returns {Promise<Array>} 搜索结果列表
   */
  async search(query) {
    try {
      console.log(chalk.blue(`正在搜索技能: ${query}...`));
      
      // OpenClaw 可能没有直接的搜索命令，这里使用模拟数据
      // 实际实现时应替换为真实的搜索 API
      const mockSkills = [
        { name: 'voice-call', description: '语音通话功能' },
        { name: 'image-generator', description: '图像生成功能' },
        { name: 'code-assistant', description: '代码辅助功能' },
        { name: 'translation', description: '翻译功能' },
        { name: 'weather', description: '天气查询功能' }
      ];
      
      const results = mockSkills.filter(skill => 
        skill.name.includes(query) || skill.description.includes(query)
      );
      
      console.log(chalk.green(`找到 ${results.length} 个相关技能:`));
      for (const skill of results) {
        console.log(chalk.white(`- ${skill.name}: ${skill.description}`));
      }
      
      return results;
    } catch (error) {
      console.error(chalk.red(`❌ 搜索失败: ${error.message}`));
      return [];
    }
  }
  
  /**
   * 交互式管理界面
   */
  async interactiveManage() {
    console.log(chalk.yellow('=== Skills 管理中心 ==='));
    
    while (true) {
      const choice = await inquirer.prompt({
        type: 'list',
        name: 'action',
        message: '请选择操作:',
        choices: [
          { name: '查看已安装的技能', value: 'list' },
          { name: '安装新技能', value: 'install' },
          { name: '卸载技能', value: 'uninstall' },
          { name: '启用/禁用技能', value: 'toggle' },
          { name: '查看技能详情', value: 'details' },
          { name: '搜索技能', value: 'search' },
          { name: '更新技能', value: 'update' },
          { name: '返回主菜单', value: 'exit' }
        ]
      });
      
      switch (choice.action) {
        case 'list':
          await this._listSkills();
          break;
        case 'install':
          await this._installSkill();
          break;
        case 'uninstall':
          await this._uninstallSkill();
          break;
        case 'toggle':
          await this._toggleSkill();
          break;
        case 'details':
          await this._showSkillDetails();
          break;
        case 'search':
          await this._searchSkills();
          break;
        case 'update':
          await this._updateSkills();
          break;
        case 'exit':
          console.log(chalk.green('退出 Skills 管理中心'));
          return;
      }
      
      console.log('');
    }
  }
  
  /**
   * 显示已安装技能列表
   */
  async _listSkills() {
    const skills = await this.listInstalled();
    
    if (skills.length === 0) {
      console.log(chalk.yellow('没有已安装的技能'));
      return;
    }
    
    console.log(chalk.green('=== 已安装的技能 ==='));
    for (const skill of skills) {
      const details = await this.getDetails(skill.name);
      const status = details?.enabled ? chalk.green('启用') : chalk.yellow('禁用');
      console.log(chalk.white(`- ${skill.name} [${status}]`));
    }
  }
  
  /**
   * 安装技能交互
   */
  async _installSkill() {
    const { name } = await inquirer.prompt({
      type: 'input',
      name: 'name',
      message: '请输入要安装的技能名称:',
      validate: (input) => input.trim() !== ''
    });
    
    await this.install(name.trim());
  }
  
  /**
   * 卸载技能交互
   */
  async _uninstallSkill() {
    const skills = await this.listInstalled();
    
    if (skills.length === 0) {
      console.log(chalk.yellow('没有已安装的技能可卸载'));
      return;
    }
    
    const { name } = await inquirer.prompt({
      type: 'list',
      name: 'name',
      message: '请选择要卸载的技能:',
      choices: skills.map(skill => skill.name)
    });
    
    const { confirm } = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: `确定要卸载技能 ${name} 吗？`,
      default: false
    });
    
    if (confirm) {
      await this.uninstall(name);
    }
  }
  
  /**
   * 启用/禁用技能交互
   */
  async _toggleSkill() {
    const skills = await this.listInstalled();
    
    if (skills.length === 0) {
      console.log(chalk.yellow('没有已安装的技能'));
      return;
    }
    
    const { name } = await inquirer.prompt({
      type: 'list',
      name: 'name',
      message: '请选择要操作的技能:',
      choices: skills.map(skill => skill.name)
    });
    
    const details = await this.getDetails(name);
    const action = details.enabled ? '禁用' : '启用';
    
    const { confirm } = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: `确定要 ${action} 技能 ${name} 吗？`,
      default: true
    });
    
    if (confirm) {
      if (details.enabled) {
        await this.disable(name);
      } else {
        await this.enable(name);
      }
    }
  }
  
  /**
   * 显示技能详情交互
   */
  async _showSkillDetails() {
    const skills = await this.listInstalled();
    
    if (skills.length === 0) {
      console.log(chalk.yellow('没有已安装的技能'));
      return;
    }
    
    const { name } = await inquirer.prompt({
      type: 'list',
      name: 'name',
      message: '请选择要查看的技能:',
      choices: skills.map(skill => skill.name)
    });
    
    const details = await this.getDetails(name);
    
    if (details) {
      console.log(chalk.green(`=== ${details.name} 详情 ===`));
      console.log(chalk.white(`版本: ${details.version}`));
      console.log(chalk.white(`描述: ${details.description}`));
      console.log(chalk.white(`作者: ${details.author}`));
      const status = details.enabled ? chalk.green('启用') : chalk.yellow('禁用');
      console.log(chalk.white(`状态: ${status}`));
    }
  }
  
  /**
   * 搜索技能交互
   */
  async _searchSkills() {
    const { query } = await inquirer.prompt({
      type: 'input',
      name: 'query',
      message: '请输入搜索关键词:',
      default: ''
    });
    
    await this.search(query);
  }
  
  /**
   * 更新技能交互
   */
  async _updateSkills() {
    const { choice } = await inquirer.prompt({
      type: 'list',
      name: 'choice',
      message: '请选择更新方式:',
      choices: [
        { name: '更新所有技能', value: 'all' },
        { name: '更新特定技能', value: 'specific' }
      ]
    });
    
    if (choice === 'all') {
      await this.update();
    } else {
      const skills = await this.listInstalled();
      
      if (skills.length === 0) {
        console.log(chalk.yellow('没有已安装的技能可更新'));
        return;
      }
      
      const { name } = await inquirer.prompt({
        type: 'list',
        name: 'name',
        message: '请选择要更新的技能:',
        choices: skills.map(skill => skill.name)
      });
      
      await this.update(name);
    }
  }
}

module.exports = { SkillsManager };