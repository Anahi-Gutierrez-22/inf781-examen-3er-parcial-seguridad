// src/notes/notes.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Note } from './entities/note.entity';
import { CreateNoteDto } from './dtos/create-note.dto';
import { UpdateNoteDto } from './dtos/update-note.dto';

@Injectable()
export class NotesService {
  constructor(@InjectRepository(Note) private notesRepo: Repository<Note>) {}

  // Crear nota
  create(dto: CreateNoteDto, ownerId: string): Promise<Note> {
    const note = this.notesRepo.create({ ...dto, ownerId });
    return this.notesRepo.save(note);
  }

  // Listar notas del usuario
  findAll(ownerId: string): Promise<Note[]> {
    return this.notesRepo.findBy({ ownerId });
  }

  // Obtener una nota
  async findOne(id: string, ownerId: string): Promise<Note> {
    const note = await this.notesRepo.findOneBy({ id, ownerId });
    if (!note) throw new NotFoundException('Nota no encontrada');
    return note;
  }

  // Actualizar nota
  async update(id: string, dto: UpdateNoteDto, ownerId: string): Promise<Note> {
    const note = await this.findOne(id, ownerId);
    Object.assign(note, dto);
    return this.notesRepo.save(note);
  }

  // Eliminar nota
  async remove(id: string, ownerId: string): Promise<void> {
    const note = await this.findOne(id, ownerId);
    await this.notesRepo.remove(note);
  }
}