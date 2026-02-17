int calculateDaysBetween(String? start, String? end) {
  if (start == null || end == null) return 0;

  try {
    final startDate = DateTime.parse(start);
    final endDate = DateTime.parse(end);

    return endDate.difference(startDate).inDays + 1;
  } catch (e) {
    return 0;
  }
}
