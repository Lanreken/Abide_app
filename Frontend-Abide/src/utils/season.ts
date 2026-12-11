export const getSeasonLabel = (date: Date): string => {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const inRange = (startMonth: number, startDay: number, endMonth: number, endDay: number) => {
    const start = startMonth * 100 + startDay;
    const current = month * 100 + day;
    const end = endMonth * 100 + endDay;
    if (start <= end) {
      return current >= start && current <= end;
    }
    return current >= start || current <= end;
  };

  if (inRange(3, 20, 6, 20)) {
    return 'Spring';
  }

  if (inRange(6, 21, 9, 21)) {
    return 'Summer';
  }

  if (inRange(9, 22, 12, 20)) {
    return 'Autumn';
  }

  return 'Winter';
};
