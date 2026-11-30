import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';

/// Label shown in an employee picker.
/// Email separates people who share a name. A repeated label also gets the
/// employee number, then a short id, so the choice maps back to one person.
String guardSelectionLabel(GuardResponseData guard, Iterable<GuardResponseData> guards) {
  final base = guard.nameWithEmail.trim();
  final sameLabel = guards.where((e) => e.nameWithEmail.trim() == base).toList();
  if (sameLabel.length <= 1) return base;

  final number = guard.guard?.guardNumber?.trim();
  if (number != null && number.isNotEmpty) {
    final sameNumber = sameLabel.where((e) => e.guard?.guardNumber?.trim() == number).length;
    if (sameNumber <= 1) return '$base · $number';
  }

  final id = guard.id?.trim() ?? '';
  if (id.isEmpty) return base;
  final suffix = id.length > 6 ? id.substring(id.length - 6) : id;
  return '$base · $suffix';
}

/// One employee for a picker value.
/// Matches id, then the unique picker label, then a name only when that name
/// belongs to a single employee.
GuardResponseData? findGuardBySelection(Iterable<GuardResponseData> guards, String selected) {
  final value = selected.trim();
  if (value.isEmpty) return null;
  final list = guards.toList();

  final byId = list.where((e) => e.id == value).toList();
  if (byId.length == 1) return byId.first;

  final byLabel = list.where((e) => guardSelectionLabel(e, list) == value).toList();
  if (byLabel.length == 1) return byLabel.first;

  final byName = list.where((e) => (e.name?.trim() ?? '') == value).toList();
  if (byName.length == 1) return byName.first;
  return null;
}

/// Picker match first. [originalId] is used only while the field still shows
/// that employee's name or label, so a failed lookup cannot switch people.
String? resolveSelectedGuardId({
  required Iterable<GuardResponseData> guards,
  required String selectedLabel,
  String? originalId,
  String? originalName,
}) {
  final matchedId = findGuardBySelection(guards, selectedLabel)?.id?.trim() ?? '';
  if (matchedId.isNotEmpty) return matchedId;

  final fallbackId = originalId?.trim() ?? '';
  if (fallbackId.isEmpty) return null;

  final label = selectedLabel.trim();
  final name = originalName?.trim() ?? '';
  if (name.isNotEmpty && label == name) return fallbackId;

  final original = guards.where((e) => e.id == fallbackId).toList();
  if (original.length == 1 && guardSelectionLabel(original.first, guards) == label) {
    return fallbackId;
  }
  return null;
}

/// Replaces a stored name with the unique picker label once the roster is loaded.
/// Leaves a value the user already changed.
String? refreshedGuardLabel({
  required Iterable<GuardResponseData> guards,
  required String currentLabel,
  String? originalId,
  String? originalName,
}) {
  final id = originalId?.trim() ?? '';
  if (id.isEmpty) return null;
  final match = guards.where((e) => e.id == id).toList();
  if (match.length != 1) return null;

  final label = guardSelectionLabel(match.first, guards);
  final current = currentLabel.trim();
  final name = originalName?.trim() ?? '';
  if (current.isEmpty || current == name || current == label) return label;
  return null;
}

List<GuardResponseData> selectableGuards(Iterable<GuardResponseData> guards, {String? includeId, bool activeOnly = true}) {
  return guards.where((e) {
    if ((e.id ?? '').isEmpty) return false;
    if (includeId != null && includeId.isNotEmpty && e.id == includeId) return true;
    if (!activeOnly) return true;
    return e.isActive == ActiveStatus.active.value;
  }).toList();
}

List<String> guardPickerItems(Iterable<GuardResponseData> guards, {String? includeId, bool activeOnly = true}) {
  final visible = selectableGuards(guards, includeId: includeId, activeOnly: activeOnly);
  return visible.map((e) => guardSelectionLabel(e, guards)).where((label) => label.isNotEmpty).toList();
}
