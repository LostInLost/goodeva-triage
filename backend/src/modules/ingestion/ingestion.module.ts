import { Module } from '@nestjs/common';
import { IncomingMessagesRepository } from '../../database/repositories/incoming-messages.repository';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';

@Module({
  controllers: [IngestionController],
  providers: [IngestionService, IncomingMessagesRepository],
})
export class IngestionModule {}

