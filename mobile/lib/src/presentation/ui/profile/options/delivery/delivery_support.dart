import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:mime/mime.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/environment/environment.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

const int deliveryMaxFiles = 5;
const int deliveryMaxFileMb = 25;

bool _timeZonesReady = false;

tz.Location deliveryLocation(String timeZone) {
  if (!_timeZonesReady) {
    tzdata.initializeTimeZones();
    _timeZonesReady = true;
  }
  final normalized = timeZone == 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone;
  try {
    return tz.getLocation(normalized.trim().isEmpty ? 'UTC' : normalized);
  } catch (_) {
    return tz.getLocation('UTC');
  }
}

DateTime deliveryExpectedInstant({
  required DateTime date,
  required int hour,
  required int minute,
  required String timeZone,
}) {
  final location = deliveryLocation(timeZone);
  return tz.TZDateTime(location, date.year, date.month, date.day, hour, minute);
}

bool deliveryInstantIsFuture(DateTime instant, String timeZone) {
  final location = deliveryLocation(timeZone);
  final zoned = instant is tz.TZDateTime ? instant : tz.TZDateTime.from(instant.toUtc(), location);
  return zoned.isAfter(tz.TZDateTime.now(location));
}

String formatDeliveryWhen(DateTime? value, String timeZone, String languageCode) {
  if (value == null) return '';
  return DateFormat('dd-MM-yyyy HH:mm', languageCode).format(value.toCompanyTimeZone(timeZone));
}

String formatDeliveryHistoryWhen(DateTime? value, String timeZone, String languageCode) {
  if (value == null) return '';
  return DateFormat('dd MMM yyyy, hh:mm a', languageCode).format(value.toCompanyTimeZone(timeZone));
}

String deliveryMediaUrl(String fileUrl) {
  if (fileUrl.startsWith('http')) return fileUrl;
  return '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$fileUrl';
}

/// Matches the web status badge: yellow while waiting, the app primary while
/// awaiting delivery, orange once received, indigo after approval, and green
/// once completed.
Color? deliveryStatusColor(int status) {
  return switch (DeliveryStatus.fromValue(status)) {
    DeliveryStatus.waitingForGuard => const Color(0xFFEAB308),
    DeliveryStatus.received => const Color(0xFFEA580C),
    DeliveryStatus.approved => const Color(0xFF6366F1),
    DeliveryStatus.completed => const Color(0xFF15803D),
    DeliveryStatus.expected || null => null,
  };
}

String deliveryStatusLabel(AppLocalizations l10n, int status) {
  return switch (DeliveryStatus.fromValue(status)) {
    DeliveryStatus.waitingForGuard => l10n.deliveryStatusWaiting,
    DeliveryStatus.expected => l10n.deliveryStatusExpected,
    DeliveryStatus.received => l10n.deliveryStatusReceived,
    DeliveryStatus.approved => l10n.deliveryStatusApproved,
    DeliveryStatus.completed => l10n.deliveryStatusClosed,
    null => l10n.deliveryTitle,
  };
}

String deliveryOriginLabel(AppLocalizations l10n, int origin) {
  return origin == DeliveryOrigin.walkIn.value ? l10n.deliveryWalkIn : l10n.deliveryExpectedOrigin;
}

String deliveryActivityLabel(AppLocalizations l10n, int action) {
  return switch (DeliveryActivityAction.fromValue(action)) {
    DeliveryActivityAction.created => l10n.deliveryActionCreated,
    DeliveryActivityAction.accepted => l10n.deliveryActionAccepted,
    DeliveryActivityAction.reminded => l10n.deliveryActionReminded,
    DeliveryActivityAction.received => l10n.deliveryActionReceived,
    DeliveryActivityAction.approved => l10n.deliveryActionApproved,
    DeliveryActivityAction.completed => l10n.deliveryActionClosed,
    DeliveryActivityAction.assigned => l10n.deliveryActionAssigned,
    null => l10n.deliveryActivity,
  };
}

Future<List<DeliveryDocument>> uploadDeliveryFiles({
  required AmazonRepository amazonRepository,
  required List<XFile> files,
}) async {
  if (files.isEmpty) return const [];
  final uploaded = await amazonRepository.uploadUserFilesToS3(files: files, folderType: 'document');
  final documents = <DeliveryDocument>[];
  for (var index = 0; index < uploaded.length; index++) {
    final file = uploaded[index];
    final key = file.filename?.trim() ?? '';
    if (key.isEmpty) continue;
    final length = file.xFile == null ? 0 : await file.xFile!.length();
    if (length <= 0) continue;
    final source = file.xFile ?? (index < files.length ? files[index] : null);
    documents.add(
      DeliveryDocument(
        name: path.basename(source?.name ?? 'file'),
        type: lookupMimeType(source?.path ?? '') ?? '',
        fileUrl: key.replaceAll('\\', '/').replaceFirst(RegExp(r'^/+'), ''),
        size: length,
      ),
    );
  }
  return documents;
}

List<XFile> deliveryFilesFromPicker(List<PlatformFile> files) {
  return files.where((file) => file.path != null && file.path!.isNotEmpty).map((file) => XFile(file.path!)).toList();
}
