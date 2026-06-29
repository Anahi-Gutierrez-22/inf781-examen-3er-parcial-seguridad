// src/notes/notes.controller.ts
import { Controller, Post, Get, Patch, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express'; // Importar como tipo
import { NotesService } from './notes.service';
import { CreateNoteDto } from './dtos/create-note.dto';
import { UpdateNoteDto } from './dtos/update-note.dto';

@Controller('notes')
@UseGuards(AuthGuard('jwt-access'))
export class NotesController {
  constructor(private notesService: NotesService) {}

  @Post()
  create(@Body() dto: CreateNoteDto, @Req() req: Request) {
    if (!req.user) throw new Error('Usuario no autenticado');
    return this.notesService.create(dto, req.user['id']);
  }

  @Get()
  findAll(@Req() req: Request) {
    if (!req.user) throw new Error('Usuario no autenticado');
    return this.notesService.findAll(req.user['id']);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: Request) {
    if (!req.user) throw new Error('Usuario no autenticado');
    return this.notesService.findOne(id, req.user['id']);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateNoteDto,
    @Req() req: Request,
  ) {
    if (!req.user) throw new Error('Usuario no autenticado');
    return this.notesService.update(id, dto, req.user['id']);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: Request) {
    if (!req.user) throw new Error('Usuario no autenticado');
    return this.notesService.remove(id, req.user['id']);
  }
}