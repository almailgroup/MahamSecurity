import 'package:intl/intl.dart';

extension DateTimeExtensions on DateTime {
  String toLocalString([String format = 'yyyy-MM-dd HH:mm:ss', String lang = 'en']) {
    var strDate = DateFormat(format, lang).format(toLocal());
    return strDate;
  }

  String toUtcString([String format = 'yyyy-MM-dd HH:mm:ss']) {
    var strDate = DateFormat(format).format(toUtc());
    return strDate;
  }

  bool get isToday {
    var now = DateTime.now();
    return day == now.day && month == now.month && year == now.year;
  }

  bool isSameDay(DateTime dateTime) {
    return day == dateTime.day && month == dateTime.month && year == dateTime.year;
  }

  String dateFormat([String format = "dd/MM/yyyy"]) {
    var strDate = DateFormat(format, 'en').format(this);
    return strDate;
  }

  DateTime toDate() {
    return DateTime(year, month, day);
  }

  String getGreetingMessage() {
    if (hour < 12) {
      return "Good Morning";
    } else if (hour < 17) {
      return "Good Afternoon";
    } else {
      return "Good Evening";
    }
  }
}

DateTime? mergeDateAndTime(String? date, String startTime) {
  if (date == null) return null;
  final localDate = DateTime.parse(date).toLocal();
  final parts = startTime.split(':');
  final hour = int.parse(parts[0]);
  final minute = int.parse(parts[1]);

  return DateTime(localDate.year, localDate.month, localDate.day, hour, minute);
}
