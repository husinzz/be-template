import amqp from "amqplib";
import logger from "@/helper/logger";
import { dateNow } from "@/constant/time";

export class AMQPConnection {
  private connection: amqp.ChannelModel | null = null;
  private channels: Map<string, amqp.Channel> = new Map();
  private isConnecting: boolean = false;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private readonly connectionUrl: string | amqp.Options.Connect;

  constructor(connectionUrl: string | amqp.Options.Connect) {
    this.connectionUrl = connectionUrl;
  }

  async connect(): Promise<void> {
    if (this.isConnecting) {
      logger.info(`[AMQP] ${dateNow()} : Connection already in progress`);
      return;
    }

    if (this.connection) {
      logger.info(`[AMQP] ${dateNow()} : Already connected`);
      return;
    }

    this.isConnecting = true;

    try {
      logger.info(`[AMQP] ${dateNow()} : Attempting to connect to RabbitMQ`);

      this.connection = await amqp.connect(this.connectionUrl);

      logger.info(`[AMQP] ${dateNow()} : RabbitMQ connection established!`);

      this.setupConnectionEventListeners();
      this.isConnecting = false;
    } catch (error) {
      this.isConnecting = false;
      logger.error(`[AMQP] ${dateNow()} : Connection failed - ${error}`);
      this.scheduleReconnect();
      throw error;
    }
  }

  private setupConnectionEventListeners(): void {
    if (!this.connection) return;

    this.connection.on("close", () => {
      logger.error(`[AMQP] ${dateNow()} : Connection closed`);
      this.handleConnectionLoss();
    });

    this.connection.on("error", (error) => {
      logger.error(`[AMQP] ${dateNow()} : Connection error - ${error}`);
      this.handleConnectionLoss();
    });
  }

  private handleConnectionLoss(): void {
    this.connection = null;
    this.channels.clear();
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    logger.info(`[AMQP] ${dateNow()} : Scheduling reconnect in 5 seconds`);

    this.reconnectTimeout = setTimeout(async () => {
      try {
        await this.connect();
      } catch (error) {
        logger.error(`[AMQP] ${dateNow()} : Reconnect attempt failed`);
      }
    }, 5000);
  }

  async createChannel(channelId: string): Promise<amqp.Channel> {
    if (!this.connection) {
      throw new Error("No AMQP connection available");
    }

    if (this.channels.has(channelId)) {
      return this.channels.get(channelId)!;
    }

    try {
      const channel = await this.connection.createChannel();

      channel.on("error", (error) => {
        logger.error(
          `[AMQP] ${dateNow()} : Channel ${channelId} error - ${error}`,
        );
        this.channels.delete(channelId);
      });

      channel.on("close", () => {
        logger.info(`[AMQP] ${dateNow()} : Channel ${channelId} closed`);
        this.channels.delete(channelId);
      });

      this.channels.set(channelId, channel);
      logger.info(`[AMQP] ${dateNow()} : Channel ${channelId} created`);

      return channel;
    } catch (error) {
      logger.error(
        `[AMQP] ${dateNow()} : Failed to create channel ${channelId} - ${error}`,
      );
      throw error;
    }
  }

  async getChannel(channelId: string): Promise<amqp.Channel> {
    if (this.channels.has(channelId)) {
      return this.channels.get(channelId)!;
    }

    return await this.createChannel(channelId);
  }

  async createQueue(
    channelId: string,
    queueName: string,
    options?: amqp.Options.AssertQueue,
  ): Promise<void> {
    const channel = await this.getChannel(channelId);

    const fullQueueName = `${process.env.NODE_ENV}.${queueName}`;

    try {
      await channel.assertQueue(fullQueueName, options);
      logger.info(
        `[AMQP] ${dateNow()} : Queue ${fullQueueName} created/asserted`,
      );
    } catch (error) {
      logger.error(
        `[AMQP] ${dateNow()} : Failed to create queue ${fullQueueName} - ${error}`,
      );
      throw error;
    }
  }

  async createExchange(
    channelId: string,
    exchangeName: string,
    type: string,
    options?: amqp.Options.AssertExchange,
  ): Promise<void> {
    const channel = await this.getChannel(channelId);

    const fullExchangeName = `${process.env.NODE_ENV}.${exchangeName}`;

    try {
      await channel.assertExchange(fullExchangeName, type, options);
      logger.info(
        `[AMQP] ${dateNow()} : Exchange ${fullExchangeName} created/asserted`,
      );
    } catch (error) {
      logger.error(
        `[AMQP] ${dateNow()} : Failed to create exchange ${fullExchangeName} - ${error}`,
      );
      throw error;
    }
  }

  async publish(
    channelId: string,
    queueName: string,
    message: any,
  ): Promise<boolean> {
    const channel = await this.getChannel(channelId);

    const fullQueueName = `${process.env.NODE_ENV}.${queueName}`;
    const messageBuffer = Buffer.from(JSON.stringify(message));

    try {
      const result = channel.sendToQueue(fullQueueName, messageBuffer, {
        persistent: true,
      });

      if (result) {
        logger.info(
          `[AMQP] ${dateNow()} : Message published to ${fullQueueName}`,
        );
      } else {
        logger.warn(
          `[AMQP] ${dateNow()} : Message could not be published to ${fullQueueName} - queue full`,
        );
      }

      return result;
    } catch (error) {
      logger.error(
        `[AMQP] ${dateNow()} : Failed to publish message to ${fullQueueName} - ${error}`,
      );
      throw error;
    }
  }

  async consume(
    channelId: string,
    queueName: string,
    callback: (
      message: amqp.ConsumeMessage | null,
      channel: amqp.Channel,
    ) => void,
    options?: amqp.Options.Consume,
  ): Promise<void> {
    const channel = await this.getChannel(channelId);

    const fullQueueName = `${process.env.NODE_ENV}.${queueName}`;

    try {
      await channel.consume(fullQueueName, (msg) => callback(msg, channel), {
        noAck: false,
        ...options,
      });

      logger.info(
        `[AMQP] ${dateNow()} : Started consuming from ${fullQueueName}`,
      );
    } catch (error) {
      logger.error(
        `[AMQP] ${dateNow()} : Failed to start consuming from ${fullQueueName} - ${error}`,
      );
      throw error;
    }
  }

  async ack(channelId: string, message: amqp.ConsumeMessage): Promise<void> {
    const channel = await this.getChannel(channelId);
    channel.ack(message);
  }

  async nack(
    channelId: string,
    message: amqp.ConsumeMessage,
    allUpTo: boolean = false,
    requeue: boolean = true,
  ): Promise<void> {
    const channel = await this.getChannel(channelId);
    channel.nack(message, allUpTo, requeue);
  }

  isConnected(): boolean {
    return this.connection !== null;
  }

  async disconnect(): Promise<void> {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    for (const [channelId, channel] of this.channels) {
      try {
        await channel.close();
        logger.info(`[AMQP] ${dateNow()} : Channel ${channelId} closed`);
      } catch (error) {
        logger.error(
          `[AMQP] ${dateNow()} : Error closing channel ${channelId} - ${error}`,
        );
      }
    }

    this.channels.clear();

    if (this.connection) {
      try {
        await this.connection.close();
        logger.info(`[AMQP] ${dateNow()} : Connection closed`);
      } catch (error) {
        logger.error(
          `[AMQP] ${dateNow()} : Error closing connection - ${error}`,
        );
      }

      this.connection = null;
    }
  }
}

const amqpconnection = new AMQPConnection(
  process.env.RMQ || "http://localhost",
);
export default amqpconnection;

