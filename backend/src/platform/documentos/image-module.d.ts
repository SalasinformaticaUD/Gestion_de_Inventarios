declare module 'docxtemplater-image-module-free' {
  import Docxtemplater from 'docxtemplater';
  class ImageModule implements Docxtemplater.Module {
    name: string;
    constructor(options: { centered: boolean; getImage(value: unknown): Buffer; getSize(image: Buffer): [number, number] });
  }
  export = ImageModule;
}
