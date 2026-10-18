import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomBytes } from 'node:crypto';
import { extname, join } from 'node:path';
import { Auth } from '../common/roles';

const UPLOAD_DIR = join(__dirname, '..', '..', 'uploads');
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

// Admin-only image uploads (banner photos, etc.) — stored on local disk and
// served back statically from /uploads, see main.ts's useStaticAssets. The
// returned url is root-relative so every app (admin web, customer phone)
// can prefix it with whichever host it already talks to the API on,
// instead of this server baking in a hostname (like "localhost") that
// wouldn't mean anything to a physical phone on the network.
@Auth('ADMIN')
@Controller('uploads')
export class UploadsController {
  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req, file, cb) => {
          cb(null, `${Date.now()}-${randomBytes(6).toString('hex')}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: MAX_SIZE_BYTES },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_TYPES.has(file.mimetype)) {
          cb(new BadRequestException('Only JPG, PNG, WEBP or GIF images are allowed'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');
    return { url: `/uploads/${file.filename}` };
  }
}
