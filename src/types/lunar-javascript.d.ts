declare module 'lunar-javascript' {
  export interface Lunar {
    getFestivals(): string[]
    getOtherFestivals(): string[]
    getJieQi(): string
    getDayInChinese(): string
    getMonthInChinese(): string
  }

  export interface Solar {
    getFestivals(): string[]
    getLunar(): Lunar
    toYmd(): string
  }

  export const Solar: {
    fromDate(date: Date): Solar
    fromYmd(year: number, month: number, day: number): Solar
  }
}
