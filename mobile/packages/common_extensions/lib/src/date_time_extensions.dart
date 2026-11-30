import 'package:common_extensions/common_extensions.dart';
import 'package:intl/intl.dart';
import 'package:timezone/timezone.dart' as tz;
import 'package:timezone/data/latest.dart' as tz;

extension DateTimeExtensions on DateTime {
  String toLocalString([String format = 'yyyy-MM-dd HH:mm:ss', String lang = 'en']) {
    var strDate = DateFormat(format, lang).format(toLocal());
    return strDate;
  }

  String toUtcString([String format = 'yyyy-MM-dd HH:mm:ss', String lang = 'en']) {
    var strDate = DateFormat(format, lang).format(toUtc());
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

  String convertUtcToZone(String timeZone, [String format = 'yyyy-MM-dd', String lang = 'en']) {
    if (timeZone.isNullOrEmpty) {
      return toLocalString(format, lang);
    }
    tz.initializeTimeZones();
    // Get location
    final location = _getLocation(timeZone);

    // Convert
    final converted = tz.TZDateTime.from(this, location);

    return DateFormat(format, lang).format(converted);
  }

  DateTime toCompanyTimeZone(String timeZone) {
    if (timeZone.isNullOrEmpty) {
      return toLocal();
    }
    tz.initializeTimeZones();
    final location = _getLocation(timeZone);
    return tz.TZDateTime.from(this, location);
  }
}

tz.Location _getLocation(String timeZone) {
  try {
    final normalizedZone = timeZone == 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone;
    return tz.getLocation(normalizedZone);
  } catch (e) {
    try {
      return tz.getLocation('Asia/Kuwait');
    } catch (e) {
      return tz.local;
    }
  }
}

DateTime getTimezoneCurrentDate(String timezone) {
  if (timezone.isNullOrEmpty) {
    return DateTime.now();
  }
  tz.initializeTimeZones();
  final location = _getLocation(timezone);
  final now = tz.TZDateTime.now(location);

  return now;
}

String getLocalCurrentDate(String timezone) {
  if (timezone.isNullOrEmpty) {
    return DateTime.now().toLocalString('yyyy-MM-dd');
  }
  tz.initializeTimeZones();
  final location = _getLocation(timezone);
  final now = tz.TZDateTime.now(location);

  return "${now.year.toString().padLeft(4, '0')}-"
      "${now.month.toString().padLeft(2, '0')}-"
      "${now.day.toString().padLeft(2, '0')}";
}

String getLocalPastDate(String timezone, int days) {
  if (timezone.isNullOrEmpty) {
    return DateTime.now().subtract(Duration(days: days)).toLocalString('yyyy-MM-dd');
  }
  tz.initializeTimeZones();
  final location = _getLocation(timezone);
  final now = tz.TZDateTime.now(location);
  final pastDate = now.subtract(Duration(days: days));

  return "${pastDate.year.toString().padLeft(4, '0')}-"
      "${pastDate.month.toString().padLeft(2, '0')}-"
      "${pastDate.day.toString().padLeft(2, '0')}";
}

Future<DateTimeResult> convertCompanyTimeZoneToLocalTimeZone(
  String timezone,
  String currentTimeZone,
  DateTime fromDate,
  DateTime toDate,
  String startTime,
  String endTime,
) async {
  tz.initializeTimeZones();
  final companyTimeZone = _getLocation(timezone);
  final localTimeZone = _getLocation(currentTimeZone);

  final companyFromDate = tz.TZDateTime.from(fromDate, companyTimeZone);
  final companyToDate = tz.TZDateTime.from(toDate, companyTimeZone);

  final startParts = startTime.split(":");
  final endParts = endTime.split(":");

  final companyFromDateTime = tz.TZDateTime(
    companyTimeZone,
    companyFromDate.year,
    companyFromDate.month,
    companyFromDate.day,
    int.parse(startParts[0]),
    int.parse(startParts[1]),
  );

  final companyToDateTime = tz.TZDateTime(
    companyTimeZone,
    companyToDate.year,
    companyToDate.month,
    companyToDate.day,
    int.parse(startParts[0]),
    int.parse(startParts[1]),
  );

  final companyToLocalTime = tz.TZDateTime(
    companyTimeZone,
    companyToDate.year,
    companyToDate.month,
    companyToDate.day,
    int.parse(endParts[0]),
    int.parse(endParts[1]),
  );

  final localFromDateTime = tz.TZDateTime.from(companyFromDateTime, localTimeZone);
  final localToDateTime = tz.TZDateTime.from(companyToDateTime, localTimeZone);
  final localToTime = tz.TZDateTime.from(companyToLocalTime, localTimeZone);

  /// this is use for get only local end time

  return DateTimeResult(
    startDateTime: localFromDateTime,
    endDateTime: localToDateTime,
    startTime: DateFormat('hh:mm a').format(localFromDateTime),
    endTime: DateFormat('hh:mm a').format(localToTime),
  );
}

class DateTimeResult {
  final DateTime startDateTime;
  final DateTime endDateTime;
  final String startTime;
  final String endTime;

  DateTimeResult({required this.startDateTime, required this.endDateTime, required this.startTime, required this.endTime});
}

String convertCompanyTimeToLocalTime(String time24, String timezone, String localTimezone) {
  if (timezone.isNullOrEmpty || localTimezone.isNullOrEmpty) {
    try {
      final dateTime = DateFormat('HH:mm').parse(time24);
      return DateFormat('hh:mm a').format(dateTime);
    } catch (e) {
      return time24;
    }
  }
  try {
    tz.initializeTimeZones();
    final location = _getLocation(timezone);

    final now = DateTime.now();
    final parts = time24.split(':');
    final hour = int.parse(parts[0]);
    final minute = int.parse(parts[1]);

    final sourceDate = tz.TZDateTime(location, now.year, now.month, now.day, hour, minute);

    final localTimeZone = _getLocation(localTimezone);
    final localToTime = tz.TZDateTime.from(sourceDate, localTimeZone);

    return DateFormat('hh:mm a').format(localToTime);
  } catch (e) {
    try {
      final dateTime = DateFormat('HH:mm').parse(time24);
      return DateFormat('hh:mm a').format(dateTime);
    } catch (e) {
      return time24;
    }
  }
}
