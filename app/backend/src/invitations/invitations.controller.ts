import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { z } from "zod";
import * as C from "@requirements/contracts";
import { ActorRequest, SchemaPipe } from "../common/http.js";
import { InvitationScopeService } from "./invitation-scope.service.js";
import { InvitationsService } from "./invitations.service.js";
@Controller("projects/:projectId/invitations")
export class InvitationsController {
  constructor(
    private readonly service: InvitationsService,
    private readonly scope: InvitationScopeService,
  ) {}
  @Get("policy") policy(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
  ) {
    return this.service.policy(r.actor, p);
  }
  @Put("policy") setPolicy(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Body(new SchemaPipe(C.invitationPolicyInput))
    d: z.infer<typeof C.invitationPolicyInput>,
  ) {
    return this.service.setPolicy(r, p, d);
  }
  @Get() list(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Query(new SchemaPipe(C.invitationListQuery))
    d: z.infer<typeof C.invitationListQuery>,
  ) {
    return this.service.list(r.actor, p, d.page);
  }
  @Post() create(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Body(new SchemaPipe(C.invitationCreateInput)) d: C.InvitationCreateInput,
  ) {
    return this.service.create(r, p, d);
  }
  @Post(":id/questions/preview")
  @HttpCode(200)
  previewQuestions(
    @Req() r: ActorRequest,
    @Param(new SchemaPipe(C.invitationScope.params))
    route: z.infer<typeof C.invitationScope.params>,
    @Body(new SchemaPipe(C.invitationScope.preview))
    input: z.infer<typeof C.invitationScope.preview>,
    @Query(new SchemaPipe(C.invitationScope.query))
    _query: Record<string, never>,
  ) {
    return this.scope.preview(r.actor, route.projectId, route.id, input);
  }
  @Post(":id/questions/confirm")
  @HttpCode(200)
  confirmQuestions(
    @Req() r: ActorRequest,
    @Param(new SchemaPipe(C.invitationScope.params))
    route: z.infer<typeof C.invitationScope.params>,
    @Body(new SchemaPipe(C.invitationScope.confirm))
    input: z.infer<typeof C.invitationScope.confirm>,
    @Query(new SchemaPipe(C.invitationScope.query))
    _query: Record<string, never>,
  ) {
    return this.scope.confirm(r.actor, route.projectId, route.id, input);
  }
  @Post(":id/revoke") revoke(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(C.invitationCommand))
    d: z.infer<typeof C.invitationCommand>,
  ) {
    return this.service.revoke(r, p, id, d.expectedVersion);
  }
  @Post(":id/renew") renew(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(C.invitationRenewInput))
    d: z.infer<typeof C.invitationRenewInput>,
  ) {
    return this.service.renew(r, p, id, d);
  }
}
