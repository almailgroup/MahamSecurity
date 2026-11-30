import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

extension StringExtensions on String {
  DateTime parseUtcDateTime([String format = 'yyyy-MM-dd HH:mm:ss']) {
    var time = DateFormat(format).parseUTC(replaceAll('T', ' ').replaceAll('Z', ' '));
    return time;
  }

  DateTime parseLocalDateTime([String format = 'yyyy-MM-dd HH:mm:ss']) {
    var time = DateFormat(format).parse(replaceAll('T', ' ').replaceAll('Z', ' '));
    return time;
  }

  String dateFormat([String format = 'dd/MM/yyyy']) {
    try {
      final time = DateTime.tryParse(this) ?? parseUtcDateTime();
      return time.dateFormat(format);
    } catch (_) {
      return this;
    }
  }

  String obscureEmail([int? length = 3]) {
    if (isEmpty) return this;
    var parts = split('@');
    if (parts.first.length > 3) {
      return "${parts.first.substring(0, length).padRight(parts.first.length, '*')}@${parts.last}";
    }
    return this;
  }

  String obscureMobileNumber() {
    if (isEmpty) return this;
    if (length > 6) {
      return substring(0, 3).padRight(length - 3, '*') + substring(length - 3, length);
    }
    return this;
  }

  String formatMobileNumber([String format = '### ### ####']) {
    Characters formatCharacters = format.characters;
    Characters numberCharacters = replaceAll(RegExp(r'[^0-9]'), '').characters;

    StringBuffer buffer = StringBuffer();
    int skipNumberCharacter = 0;
    for (final String character in formatCharacters) {
      if (character == '#') {
        final String numberCharacter = numberCharacters.skip(skipNumberCharacter).take(1).first;
        buffer.write(numberCharacter);
        skipNumberCharacter++;
      } else {
        buffer.write(character);
      }
      if (skipNumberCharacter == numberCharacters.length) break;
    }

    if (skipNumberCharacter != numberCharacters.length) {
      final remainingCharacter = numberCharacters.skip(skipNumberCharacter);
      for (final String character in remainingCharacter) {
        buffer.write(character);
      }
    }
    return buffer.toString().trim();
  }

  String get capitalize {
    if (length <= 1) return this;
    return '${this[0].toUpperCase()}${substring(1)}';
  }

  String creationLabel(String timezone, localizations) {
    final year = int.parse(substring(0, 4));
    final month = int.parse(substring(5, 7));
    final day = int.parse(substring(8, 10));

    final now = getTimezoneCurrentDate(timezone);
    final today = DateTime(now.year, now.month, now.day);
    final date = DateTime(year, month, day);

    final difference = today.difference(date).inDays;

    if (difference == 0) {
      return localizations.today;
    } else if (difference == 1) {
      return localizations.yesterday;
    } else if (difference <= 7) {
      return localizations.lastSevenDays;
    } else if (difference <= 30) {
      return localizations.lastThirtyDays;
    } else {
      return localizations.older;
    }
  }

  String timeAgoLabel(String timezone) {
    final year = int.parse(substring(0, 4));
    final month = int.parse(substring(5, 7));
    final day = int.parse(substring(8, 10));
    final hour = int.parse(substring(11, 13));
    final minute = int.parse(substring(14, 16));

    final now = getTimezoneCurrentDate(timezone);
    final date = DateTime(year, month, day, hour, minute);
    final nowDate = DateTime(now.year, now.month, now.day, now.hour, now.minute);

    final diff = nowDate.difference(date);

    if (diff.inMinutes < 1) {
      return "Just Now";
    } else if (diff.inHours < 1) {
      return "${diff.inMinutes}m";
    } else if (diff.inDays < 1) {
      return "${diff.inHours}h";
    } else if (diff.inDays < 30) {
      return "${diff.inDays}d";
    } else {
      return date.convertUtcToZone(timezone, 'dd MMM yyyy');
    }
  }

  String toDefaultProfile() {
    final words = trim().split(RegExp(r'\s+')).where((word) => word.isNotEmpty);
    return words.map((word) => word[0]).take(2).join().toUpperCase();
  }

  bool get isImage {
    final trimmed = trim(); // Trim spaces
    final parts = trimmed.split('.');
    if (parts.length < 2) return false; // No extension present

    final extension = parts.last.toLowerCase();
    const imageExtensions = {'png', 'jpeg', 'jpg', 'webp'};

    return imageExtensions.contains(extension);
  }

  bool get isVideo {
    final trimmed = trim(); // Trim spaces
    final parts = trimmed.split('.');
    if (parts.length < 2) return false; // No extension present

    final extension = parts.last.toLowerCase();
    const videoExtensions = {'mov', 'mp4', 'mkv', 'avi'};

    return videoExtensions.contains(extension);
  }

  String get extension {
    final trimmed = trim(); // Trim spaces
    final parts = trimmed.split('.');
    if (parts.length < 2) return ''; // No extension present

    final extension = parts.last.toLowerCase();

    return extension;
  }

  bool get isSvg {
    return (toLowerCase().endsWith('svg'));
  }

  String convertToHHmmFormat({required DateFormat inputFormat, required DateFormat outputFormat}) {
    /*  final inputFormat = DateFormat('h:mm a');
    final outputFormat = DateFormat('HH:mm');*/
    final sanitizedString = replaceAll('\u202F', ' ').replaceAll('\u00A0', ' ');
    final dateTime = inputFormat.parse(sanitizedString);
    return outputFormat.format(dateTime);
  }

  TimeOfDay get parseTimeOfDay {
    final sanitizedString = replaceAll('\u202F', ' ').replaceAll('\u00A0', ' ');
    final dateTime = DateFormat('h:mm a', 'en_US').parse(sanitizedString);
    return TimeOfDay.fromDateTime(dateTime);
  }
}

String formatDuration(int totalMinutes) {
  int hours = totalMinutes ~/ 60;
  int minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return '${hours}h ${minutes}m';
  } else if (hours > 0) {
    return '${hours}h';
  } else if (minutes > 0) {
    return '${minutes}m';
  } else {
    return '0m';
  }
}

extension NullableStringExtensions on String? {
  bool get isNullOrEmpty => this?.trim().isEmpty ?? true;

  int toInt() {
    return this == null ? 0 : int.tryParse(this!) ?? 0;
  }

  double toDouble() {
    return this == null ? 0 : double.tryParse(this?.replaceAll(RegExp(r'[^0-9.]'), '') ?? '0') ?? 0.0;
  }
}

extension $ColorExtension on Color {
  Color applyOpacity(double opacity) {
    assert(opacity >= 0.0 && opacity <= 1.0);
    return withAlpha((255 * opacity).round());
  }
}
