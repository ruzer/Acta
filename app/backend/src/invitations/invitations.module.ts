import { ReviewModule } from "../review/review.module.js";
import { InvitationResponseController } from "./invitation-response.controller.js";
import { Module } from "@nestjs/common";
import { InvitationScopeService } from "./invitation-scope.service.js";
import { InvitationsService } from "./invitations.service.js";
import { InvitationsController } from "./invitations.controller.js";
@Module({
  imports: [ReviewModule],
  providers: [InvitationsService, InvitationScopeService],
  controllers: [InvitationsController, InvitationResponseController],
})
export class InvitationsModule {}
