import type { Delivery } from './api';

export type HomeStackParamList = {
  HomeList: undefined;
  DeliveryDetail: { delivery: Delivery };
};

export type RootTabParamList = {
  HomeTab: undefined;
  HistoryTab: undefined;
  ProfileTab: undefined;
};
