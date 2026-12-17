// src/firebase/services/flowerService.ts
import { 
  FieldValue,
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../config';
import { compressImage, validateImageFile, IMAGE_UPLOAD_METADATA } from '@/utils/imageCompression';

// Константы для коллекций
const FLOWERS_COLLECTION = 'flowers';

// Интерфейс для многоязычного текста
export interface MultiLanguageText {
  cs: string; // Чешский (основной)
  uk?: string; // Украинский
  en?: string; // Английский
  ru?: string; // Русский
}

// Импортируем тип ItemType из bouquetFlowerService
import { ItemType } from './bouquetFlowerService';

// Интерфейс для цветка
export type FlowerUpdate = { [K in keyof Flower]?: Flower[K] | FieldValue };

export interface Flower {
  id: string;
  name: MultiLanguageText;
  latinName?: string;
  type: string; // Теперь это просто строка, чтобы поддерживать пользовательские типы
  color: string;
  /** Оттенок цвета (#RRGGBB) из палитры или свой — для образца в админке. */
  colorHex?: string;
  price: number;
  inStock: boolean;
  stockQuantity: number;
  description?: string;
  imageUrl?: string;
  imageOrientation?: 'portrait' | 'landscape' | 'square';
  imageAspectRatio?: number;
  imageFocalPoint?: { x: number; y: number };
  /** Масштаб фото в окне конструктора: 1 — заполнить, < 1 — уменьшить с полями. */
  imageZoom?: number;
  itemType?: ItemType; // Вид элемента: цветок, упаковка или дополнение
  forCustomBouquet?: boolean; // Флаг, указывающий, что элемент используется для букетов
  createdAt?: Date;
  updatedAt?: Date;
}

// Получение всех цветов
export const getAllFlowers = async (): Promise<Flower[]> => {
  try {
    const querySnapshot = await getDocs(collection(db, FLOWERS_COLLECTION));
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Flower[];
  } catch (error) {
    console.error('Error getting flowers: ', error);
    throw error;
  }
};

// Получение цветка по ID
export const getFlowerById = async (flowerId: string): Promise<Flower | null> => {
  try {
    const docRef = doc(db, FLOWERS_COLLECTION, flowerId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as Flower;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error getting flower: ', error);
    throw error;
  }
};

// Получение цветов по типу
export const getFlowersByType = async (type: string): Promise<Flower[]> => {
  try {
    const q = query(
      collection(db, FLOWERS_COLLECTION),
      where('type', '==', type)
    );
    
    const querySnapshot = await getDocs(q);
    return (querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Flower[]).sort((a, b) => (a.name.cs || '').localeCompare(b.name.cs || '', 'cs'));
  } catch (error) {
    console.error('Error getting flowers by type: ', error);
    throw error;
  }
};

// Получение цветов в наличии
export const getInStockFlowers = async (): Promise<Flower[]> => {
  try {
    const q = query(
      collection(db, FLOWERS_COLLECTION),
      where('inStock', '==', true)
    );
    
    const querySnapshot = await getDocs(q);
    return (querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Flower[]).sort((a, b) => (a.name.cs || '').localeCompare(b.name.cs || '', 'cs'));
  } catch (error) {
    console.error('Error getting in-stock flowers: ', error);
    throw error;
  }
};

// Добавление нового цветка (для админа)
export const addFlower = async (flower: Omit<Flower, 'id'>, imageFile?: File): Promise<string> => {
  try {
    if (imageFile) {
      const error = validateImageFile(imageFile);
      if (error) throw new Error(error);
    }
    // Создаем цветок без изображения
    const docRef = await addDoc(collection(db, FLOWERS_COLLECTION), {
      ...flower,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    // Если есть файл изображения, загружаем его
    if (imageFile) {
      const imageRef = ref(storage, `flowers/${docRef.id}.webp`);
      const compressed = await compressImage(imageFile, { maxSizeMB: 0.5, maxWidthOrHeight: 1200, quality: 0.85, fileType: 'image/webp' });
      await uploadBytes(imageRef, compressed.file, IMAGE_UPLOAD_METADATA);
      const baseUrl = await getDownloadURL(imageRef);
      const imageUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}v=${Date.now()}`;
      
      // Обновляем цветок с URL изображения
      await updateDoc(docRef, {
        imageUrl,
        imageOrientation: compressed.orientation,
        imageAspectRatio: compressed.aspectRatio,
      });
    }
    
    return docRef.id;
  } catch (error) {
    console.error('Error adding flower: ', error);
    throw error;
  }
};

// Обновление цветка (для админа)
export const updateFlower = async (
  flowerId: string, 
  flowerData: FlowerUpdate,
  imageFile?: File
): Promise<void> => {
  try {
    const previous = imageFile ? await getFlowerById(flowerId) : null;
    let uploadedUrl: string | undefined;

    const flowerRef = doc(db, FLOWERS_COLLECTION, flowerId);
    
    // Обновляем дату изменения
    flowerData.updatedAt = new Date();
    
    // Если есть новый файл изображения, загружаем его
    if (imageFile) {
      // Загружаем новое изображение
      const imageRef = ref(storage, `flowers/${flowerId}.webp`);
      const compressed = await compressImage(imageFile, { maxSizeMB: 0.5, maxWidthOrHeight: 1200, quality: 0.85, fileType: 'image/webp' });
      await uploadBytes(imageRef, compressed.file, IMAGE_UPLOAD_METADATA);
      const baseUrl = await getDownloadURL(imageRef);
      const imageUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}v=${Date.now()}`;
      
      // Добавляем URL изображения в обновляемые данные
      uploadedUrl = imageUrl;
      flowerData.imageUrl = imageUrl;
      flowerData.imageOrientation = compressed.orientation;
      flowerData.imageAspectRatio = compressed.aspectRatio;
    }
    
    // Обновляем цветок
    await updateDoc(flowerRef, flowerData);
    if (uploadedUrl && previous?.imageUrl) {
      try {
        const oldImageRef = ref(storage, previous.imageUrl);
        const newImageRef = ref(storage, uploadedUrl);
        // A deterministic path may have been overwritten: never delete the new image.
        if (oldImageRef.fullPath !== newImageRef.fullPath) await deleteObject(oldImageRef);
      } catch (error) {
        console.warn('Old image cleanup failed:', error);
      }
    }
  } catch (error) {
    console.error('Error updating flower: ', error);
    throw error;
  }
};

// Удаление цветка (для админа)
export const deleteFlower = async (flowerId: string): Promise<void> => {
  try {
    const previous = await getFlowerById(flowerId);
    // Удаляем цветок
    await deleteDoc(doc(db, FLOWERS_COLLECTION, flowerId));
    
    // Удаляем изображение цветка, если оно существует
    try {
      const imageRef = ref(storage, previous?.imageUrl || `flowers/${flowerId}.webp`);
      await deleteObject(imageRef);
    } catch (error) {
      // Игнорируем ошибку, если изображения нет
      console.log('No image to delete or error: ', error);
    }
  } catch (error) {
    console.error('Error deleting flower: ', error);
    throw error;
  }
};
