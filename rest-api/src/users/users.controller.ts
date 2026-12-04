import { Controller, Get, Post, Body, Patch, Param, Delete, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AdminOnly, CurrentUser } from '../auth/decorators';
import type { AuthUser } from '../auth/decorators';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    @Post()
    @AdminOnly()
    create(@Body() createUserDto: CreateUserDto) {
        return this.usersService.create(createUserDto);
    }

    @Get()
    findAll() {
        return this.usersService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.usersService.findOne(id);
    }

    @Patch(':id')
    async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto, @CurrentUser() me: AuthUser) {
        if (me.id !== id && !me.isAdmin) {
            throw new ForbiddenException('Vous ne pouvez modifier que votre propre profil');
        }
        if (updateUserDto.isAdmin !== undefined && !me.isAdmin) {
            throw new ForbiddenException('Seul un administrateur peut modifier le rôle administrateur');
        }
        // Un jeton volé ne doit pas suffire à changer le mot de passe de son titulaire.
        if (updateUserDto.password && me.id === id
            && !(await this.usersService.checkPassword(id, updateUserDto.currentPassword ?? ''))) {
            throw new BadRequestException('Mot de passe actuel incorrect');
        }
        return this.usersService.update(id, updateUserDto);
    }

    @Delete(':id')
    @AdminOnly()
    remove(@Param('id') id: string) {
        return this.usersService.remove(id);
    }
}
