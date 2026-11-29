import { collection, getDocs, query } from 'firebase/firestore';
import { db } from '../config';

// Импорт интерфейса MultiLanguageText из flowerService
import { MultiLanguageText } from './flowerService';

// Типы элементов для букета
export enum ItemType {
  FLOWER = 'flower',     // Цветок
  WRAPPING = 'wrapping', // Упаковка
  ADDITION = 'addition'  // Дополнение
}

// Тип для цветка для букета
export interface FlowerForBouquet {
  id: string;
  name: MultiLanguageText; // Теперь name является объектом MultiLanguageText
  type: string;
  color: string;
  price: number;
  imageUrl?: string;
  /** Кадрирование фото из админки (/admin/flowers) — см. FramedImage. */
  imageFocalPoint?: { x: number; y: number };
  imageZoom?: number;
  description?: string;
  stockQuantity?: number;
  inStock?: boolean;
  forCustomBouquet: boolean; // Флаг, указывающий, что цветок используется для составления букетов
  itemType: ItemType;    // Вид элемента: цветок, упаковка или дополнение
  createdAt: Date;
}

// Получение всех цветов для букетов
export const getAllFlowersForBouquet = async (): Promise<FlowerForBouquet[]> => {
  try {
    console.log('getAllFlowersForBouquet: Запрос цветов для букетов');

    // Получаем все элементы из коллекции flowers
    const flowersQuery = query(collection(db, 'flowers'));
    const flowersSnapshot = await getDocs(flowersQuery);
    console.log(`getAllFlowersForBouquet: Найдено ${flowersSnapshot.docs.length} элементов в коллекции flowers`);

    const allDocs = flowersSnapshot.docs;
    console.log(`getAllFlowersForBouquet: Всего найдено ${allDocs.length} элементов`);

    const flowers = allDocs.map(doc => {
      const data = doc.data();
      console.log(`getAllFlowersForBouquet: Обработка цветка ${doc.id}:`, data);

      // Проверяем, что name является объектом MultiLanguageText
      // Если это строка, преобразуем ее в объект MultiLanguageText
      let name = data.name;
      console.log(`getAllFlowersForBouquet: Тип поля name: ${typeof name}`);

      if (typeof name === 'string') {
        console.log(`getAllFlowersForBouquet: Преобразование строки "${name}" в объект MultiLanguageText`);
        name = { cs: name };
      }

      // Добавляем поле forCustomBouquet, если его нет
      const forCustomBouquet = data.forCustomBouquet !== undefined ? data.forCustomBouquet : true;

      // Добавляем поле itemType, если его нет
      const itemType = data.itemType !== undefined ? data.itemType : ItemType.FLOWER;

      const flower = {
        id: doc.id,
        ...data,
        name: name, // Убедимся, что name имеет правильный формат
        forCustomBouquet: forCustomBouquet, // Убедимся, что поле forCustomBouquet существует
        itemType: itemType, // Убедимся, что поле itemType существует
        createdAt: data.createdAt?.toDate() || new Date()
      };

      console.log(`getAllFlowersForBouquet: Результат обработки цветка ${doc.id}:`, flower);
      return flower;
    }) as FlowerForBouquet[];

    console.log('getAllFlowersForBouquet: Все цветы для букетов:', flowers);
    return flowers;
  } catch (error) {
    console.error('Error getting flowers for bouquet: ', error);
    throw error;
  }
};
