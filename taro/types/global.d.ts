/// <reference types="@tarojs/taro" />

declare module "*.css";
declare module "*.scss";
declare module "*.png";
declare module "*.svg";

// Taro 编译期注入的全局配置助手
declare const defineAppConfig: typeof import("@tarojs/taro").defineAppConfig;
declare const definePageConfig: typeof import("@tarojs/taro").definePageConfig;
