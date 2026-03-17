const WebSocket = require('ws');
const chalk = require('chalk');
const figlet = require('figlet');
const readline = require('readline');

/**
 * 对话模块
 */
class ChatManager {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.sessionId = null;
    this.userId = 'client-user';
    this.conversationHistory = [];
  }
  
  /**
   * 连接到 OpenClaw 网关
   * @param {string} url 网关地址，默认 ws://localhost:3000
   * @returns {Promise<boolean>} 连接是否成功
   */
  async connect(url = 'ws://localhost:3000') {
    return new Promise((resolve) => {
      try {
        this.ws = new WebSocket(url);
        
        this.ws.on('open', () => {
          console.log(chalk.green('✅ 已连接到 OpenClaw 网关'));
          this.isConnected = true;
          resolve(true);
        });
        
        this.ws.on('message', (data) => {
          this._handleMessage(data);
        });
        
        this.ws.on('close', (code, reason) => {
          this.isConnected = false;
          console.log(chalk.yellow(`❌ 连接已关闭 (${code}): ${reason}`));
        });
        
        this.ws.on('error', (error) => {
          this.isConnected = false;
          console.log(chalk.red(`❌ 连接错误: ${error.message}`));
          resolve(false);
        });
        
        // 连接超时处理
        setTimeout(() => {
          if (!this.isConnected) {
            console.log(chalk.red('❌ 连接超时'));
            resolve(false);
          }
        }, 5000);
        
      } catch (error) {
        console.log(chalk.red(`❌ 连接失败: ${error.message}`));
        resolve(false);
      }
    });
  }
  
  /**
   * 处理接收到的消息
   * @param {string} data 消息数据
   */
  _handleMessage(data) {
    try {
      const message = JSON.parse(data);
      
      switch (message.type) {
        case 'connect.challenge':
          this._handleChallenge(message);
          break;
        case 'res':
          this._handleResponse(message);
          break;
        case 'event':
          this._handleEvent(message);
          break;
        default:
          console.log(chalk.gray(`未知消息类型: ${message.type}`));
      }
    } catch (error) {
      console.log(chalk.red(`❌ 解析消息失败: ${error.message}`));
    }
  }
  
  /**
   * 处理连接挑战
   * @param {Object} message 挑战消息
   */
  _handleChallenge(message) {
    const connectRequest = {
      type: 'req',
      id: this._generateId(),
      method: 'connect',
      params: {
        minProtocol: 3,
        maxProtocol: 3,
        client: {
          id: 'openclaw-client',
          version: '1.0.0',
          platform: process.platform,
          mode: 'operator'
        },
        role: 'operator',
        scopes: ['operator.read', 'operator.write'],
        caps: [],
        commands: [],
        permissions: {},
        auth: {},
        locale: 'zh-CN',
        userAgent: 'openclaw-client/1.0.0',
        device: {
          id: 'client-device',
          publicKey: '',
          signature: '',
          signedAt: Date.now(),
          nonce: message.payload.nonce
        }
      }
    };
    
    this.ws.send(JSON.stringify(connectRequest));
  }
  
  /**
   * 处理响应消息
   * @param {Object} message 响应消息
   */
  _handleResponse(message) {
    if (message.ok) {
      switch (message.payload?.type) {
        case 'hello-ok':
          console.log(chalk.green('✅ 成功连接到 OpenClaw 服务'));
          this._initializeChat();
          break;
        case 'sessions_send.ok':
          // 消息已发送确认，等待模型响应
          break;
        case 'sessions_history.ok':
          this._handleHistoryResponse(message.payload.history);
          break;
        default:
          // 处理模型响应
          if (message.payload?.content) {
            this._displayAssistantMessage(message.payload.content);
          }
      }
    } else {
      console.log(chalk.red(`❌ 服务错误: ${message.error?.message || '未知错误'}`));
    }
  }
  
  /**
   * 处理事件消息
   * @param {Object} message 事件消息
   */
  _handleEvent(message) {
    switch (message.event) {
      case 'session.message':
        if (message.payload?.content && message.payload?.role === 'assistant') {
          this._displayAssistantMessage(message.payload.content);
        }
        break;
      case 'system.presence':
        // 处理在线状态更新
        break;
      default:
        console.log(chalk.gray(`事件: ${message.event}`));
    }
  }
  
  /**
   * 初始化聊天会话
   */
  async _initializeChat() {
    try {
      // 获取或创建会话
      const createSessionReq = {
        type: 'req',
        id: this._generateId(),
        method: 'sessions_spawn',
        params: {
          name: 'Client Session',
          model: { primary: null }, // 使用默认模型
          tags: ['client']
        }
      };
      
      this.ws.send(JSON.stringify(createSessionReq));
    } catch (error) {
      console.log(chalk.red(`❌ 初始化会话失败: ${error.message}`));
    }
  }
  
  /**
   * 发送消息
   * @param {string} text 消息内容
   */
  sendMessage(text) {
    if (!this.isConnected || !this.ws) {
      console.log(chalk.red('❌ 未连接到服务器，请先连接'));
      return;
    }
    
    if (!text.trim()) {
      return;
    }
    
    // 显示用户消息
    this._displayUserMessage(text);
    
    // 保存到历史记录
    this.conversationHistory.push({
      role: 'user',
      content: text,
      timestamp: Date.now()
    });
    
    // 发送消息到服务器
    const messageReq = {
      type: 'req',
      id: this._generateId(),
      method: 'sessions_send',
      params: {
        sessionId: this.sessionId,
        message: { text }
      }
    };
    
    this.ws.send(JSON.stringify(messageReq));
  }
  
  /**
   * 显示用户消息
   * @param {string} text 消息内容
   */
  _displayUserMessage(text) {
    console.log(chalk.blue(`
🤔 你: ${text}`));
  }
  
  /**
   * 显示助手消息
   * @param {string} text 消息内容
   */
  _displayAssistantMessage(text) {
    // 保存到历史记录
    this.conversationHistory.push({
      role: 'assistant',
      content: text,
      timestamp: Date.now()
    });
    
    console.log(chalk.green(`
🤖 OpenClaw: ${text}`));
  }
  
  /**
   * 处理历史记录响应
   * @param {Array} history 历史记录
   */
  _handleHistoryResponse(history) {
    console.log(chalk.yellow('=== 对话历史 ==='));
    history.forEach((message, index) => {
      const role = message.role === 'user' ? '你' : 'OpenClaw';
      const color = message.role === 'user' ? chalk.blue : chalk.green;
      console.log(color(`${index + 1}. ${role}: ${message.content}`));
    });
    console.log(chalk.yellow('=== 历史结束 ==='));
  }
  
  /**
   * 获取对话历史
   * @returns {Promise<Array>} 对话历史
   */
  async getHistory() {
    if (!this.isConnected || !this.ws) {
      console.log(chalk.red('❌ 未连接到服务器'));
      return [];
    }
    
    return new Promise((resolve) => {
      const historyReq = {
        type: 'req',
        id: this._generateId(),
        method: 'sessions_history',
        params: {
          sessionId: this.sessionId,
          limit: 50
        }
      };
      
      const responseHandler = (data) => {
        try {
          const message = JSON.parse(data);
          if (message.type === 'res' && message.payload?.history) {
            this.conversationHistory = message.payload.history;
            resolve(message.payload.history);
            this.ws.removeListener('message', responseHandler);
          }
        } catch (error) {
          console.log(chalk.red(`❌ 获取历史记录失败: ${error.message}`));
          resolve([]);
        }
      };
      
      this.ws.on('message', responseHandler);
      this.ws.send(JSON.stringify(historyReq));
    });
  }
  
  /**
   * 清除对话历史
   */
  clearHistory() {
    this.conversationHistory = [];
    console.log(chalk.green('✅ 对话历史已清除'));
  }
  
  /**
   * 关闭连接
   */
  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
      console.log(chalk.green('✅ 已断开连接'));
    }
  }
  
  /**
   * 生成唯一ID
   * @returns {string} 唯一ID
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
  
  /**
   * 显示聊天界面
   */
  displayChatInterface() {
    console.clear();
    
    // 显示标题
    console.log(chalk.yellow(figlet.textSync('OpenClaw', { horizontalLayout: 'full' })));
    console.log(chalk.green('=== 对话模式 ==='));
    console.log(chalk.white('输入消息与 OpenClaw 交互'));
    console.log(chalk.white('输入 /exit 退出对话'));
    console.log(chalk.white('输入 /clear 清除历史'));
    console.log(chalk.white('输入 /history 查看历史'));
    console.log('');
  }
  
  /**
   * 运行交互式聊天
   */
  async runInteractive() {
    // 连接到服务器
    const connected = await this.connect();
    if (!connected) {
      console.log(chalk.red('❌ 无法连接到 OpenClaw 服务器'));
      console.log(chalk.yellow('请确保 OpenClaw 服务正在运行'));
      return;
    }
    
    // 显示聊天界面
    this.displayChatInterface();
    
    // 等待用户输入
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const askQuestion = () => {
      rl.question(chalk.blue('你: '), (input) => {
        const command = input.trim().toLowerCase();
        
        switch (command) {
          case '/exit':
            console.log(chalk.green('再见！'));
            this.disconnect();
            rl.close();
            break;
          case '/clear':
            this.clearHistory();
            this.displayChatInterface();
            askQuestion();
            break;
          case '/history':
            this.getHistory();
            askQuestion();
            break;
          default:
            this.sendMessage(input);
            askQuestion();
        }
      });
    };
    
    askQuestion();
  }
}

module.exports = { ChatManager };