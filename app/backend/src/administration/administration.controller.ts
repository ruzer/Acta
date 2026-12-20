import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";
import {
  bulkUsersInput,
  bulkUsersConfirmInput,
  areaInput,
  areaUpdateInput,
  createUserInput,
  memberCandidatesQuery,
  membersPageQuery,
  usersPageQuery,
  memberInput,
  projectInput,
  responseDeadlineInput,
  resetPasswordInput,
  userStateInput,
} from "@requirements/contracts";
import { ActorRequest, SchemaPipe } from "../common/http.js";
import { AdministrationService } from "./administration.service.js";
import { BulkUsersService } from "./bulk-users.service.js";
@Controller()
export class AdministrationController {
  constructor(
    private readonly service: AdministrationService,
    private readonly bulkUsers: BulkUsersService,
  ) {}
  @Get("organization") organization(@Req() r: ActorRequest) {
    return this.service.organization(r.actor);
  }
  @Get("users") users(@Req() r: ActorRequest) {
    return this.service.users(r.actor);
  }
  @Get("users/page") usersPage(
    @Req() r: ActorRequest,
    @Query(new SchemaPipe(usersPageQuery))
    query: z.infer<typeof usersPageQuery>,
  ) {
    return this.service.usersPage(r.actor, query);
  }
  @Post("users") createUser(
    @Req() r: ActorRequest,
    @Body(new SchemaPipe(createUserInput)) d: z.infer<typeof createUserInput>,
  ) {
    return this.service.createUser(r, d);
  }
  @Post("users/bulk/preview") previewUsers(
    @Req() r: ActorRequest,
    @Body(new SchemaPipe(bulkUsersInput)) d: z.infer<typeof bulkUsersInput>,
  ) {
    return this.bulkUsers.preview(r.actor, d);
  }
  @Post("users/bulk/confirm") confirmUsers(
    @Req() r: ActorRequest,
    @Body(new SchemaPipe(bulkUsersConfirmInput))
    d: z.infer<typeof bulkUsersConfirmInput>,
  ) {
    return this.bulkUsers.confirm(r.actor, d);
  }
  @Post("users/:id/set-active") setActive(
    @Req() r: ActorRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(userStateInput)) d: z.infer<typeof userStateInput>,
  ) {
    return this.service.setActive(r, id, d.active);
  }
  @Post("users/:id/reset-password") reset(
    @Req() r: ActorRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(resetPasswordInput))
    d: z.infer<typeof resetPasswordInput>,
  ) {
    return this.service.resetPassword(r, id, d.temporaryPassword);
  }
  @Get("areas") areas(@Req() r: ActorRequest) {
    return this.service.areas(r.actor);
  }
  @Post("areas") createArea(
    @Req() r: ActorRequest,
    @Body(new SchemaPipe(areaInput)) d: z.infer<typeof areaInput>,
  ) {
    return this.service.createArea(r, d);
  }
  @Get("administration/projects") organizationProjects(@Req() r: ActorRequest) {
    return this.service.organizationProjects(r.actor);
  }
  @Get("administration/projects/:projectId") organizationProject(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Query(new SchemaPipe(z.strictObject({}))) _query: Record<string, never>,
  ) {
    return this.service.organizationProject(r.actor, projectId);
  }
  @Post("areas/:id") updateArea(
    @Req() r: ActorRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(areaUpdateInput)) d: z.infer<typeof areaUpdateInput>,
  ) {
    return this.service.updateArea(r, id, d);
  }
  @Get("projects/:id/response-deadline") responseDeadline(
    @Req() r: ActorRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.service.responseDeadline(r.actor, id);
  }
  @Post("projects/:id/response-deadline") setResponseDeadline(
    @Req() r: ActorRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new SchemaPipe(responseDeadlineInput))
    d: z.infer<typeof responseDeadlineInput>,
  ) {
    return this.service.setResponseDeadline(r, id, d);
  }
  @Get("projects") projects(@Req() r: ActorRequest) {
    return this.service.projects(r.actor);
  }
  @Post("projects") createProject(
    @Req() r: ActorRequest,
    @Body(new SchemaPipe(projectInput)) d: z.infer<typeof projectInput>,
  ) {
    return this.service.createProject(r, d);
  }
  @Get("projects/:projectId/members") members(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
  ) {
    return this.service.members(r.actor, p);
  }
  @Get("projects/:projectId/member-candidates")
  memberCandidates(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) projectId: string,
    @Query(new SchemaPipe(memberCandidatesQuery))
    query: z.infer<typeof memberCandidatesQuery>,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.service.memberCandidates(r.actor, projectId, query, (seconds) =>
      response.setHeader("Retry-After", String(seconds)),
    );
  }
  @Get("projects/:projectId/members/page") membersPage(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Query(new SchemaPipe(membersPageQuery))
    query: z.infer<typeof membersPageQuery>,
  ) {
    return this.service.membersPage(r.actor, p, query);
  }
  @Post("projects/:projectId/members") setMember(
    @Req() r: ActorRequest,
    @Param("projectId", ParseUUIDPipe) p: string,
    @Body(new SchemaPipe(memberInput)) d: z.infer<typeof memberInput>,
  ) {
    return this.service.setMember(r, p, d);
  }
}
