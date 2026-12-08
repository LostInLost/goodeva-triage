import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import {
  incidentQuerySchema,
  messageIdParamSchema,
  overrideTriageSchema,
  syncChannelSchema,
} from './dashboard.schema';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('metrics')
  metrics() {
    return this.dashboard.metrics();
  }

  @Get('incidents')
  incidents(@Query() query: Record<string, unknown>) {
    const parsed = incidentQuerySchema.safeParse(query);

    if (!parsed.success) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        message: 'Invalid query',
        errors: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    return this.dashboard.feed(parsed.data);
  }

  @Patch('incidents/:id/triage')
  overrideTriage(
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const messageId = messageIdParamSchema.safeParse(id);
    const payload = overrideTriageSchema.safeParse(body);

    if (!messageId.success || !payload.success) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        message: 'Invalid override payload',
      });
    }

    return this.dashboard.overrideCategory(messageId.data, payload.data.category);
  }

  @Post('incidents/:id/syncs/:channel/retry')
  @HttpCode(200)
  retrySync(
    @Param('id') id: string,
    @Param('channel') channel: string,
  ) {
    const messageId = messageIdParamSchema.safeParse(id);
    const parsedChannel = syncChannelSchema.safeParse(channel);

    if (!messageId.success || !parsedChannel.success) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        message: 'Invalid message id or channel',
      });
    }

    return this.dashboard.retrySync(messageId.data, parsedChannel.data);
  }

  @Post('incidents/:id/triage')
  @HttpCode(200)
  requeueTriage(@Param('id') id: string) {
    const messageId = messageIdParamSchema.safeParse(id);

    if (!messageId.success) {
      throw new UnprocessableEntityException({
        statusCode: 422,
        message: 'Invalid message id',
      });
    }

    return this.dashboard.requeueTriage(messageId.data);
  }
}
