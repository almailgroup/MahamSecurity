import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/repository/delivery_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';

enum DeliveryFormMode { reportReceived, expectDelivery, markReceived }

class DeliveryFormResult {
  const DeliveryFormResult({
    required this.comment,
    this.deliveryTypeId,
    this.expectedAt,
    this.files = const [],
  });

  final String comment;
  final String? deliveryTypeId;
  final DateTime? expectedAt;
  final List<XFile> files;
}

Future<DeliveryFormResult?> showDeliveryFormSheet(
  BuildContext context, {
  required DeliveryFormMode mode,
}) {
  return showModalBottomSheet<DeliveryFormResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _DeliveryFormSheet(parentContext: context, mode: mode),
  );
}

class _DeliveryFormSheet extends StatefulWidget {
  const _DeliveryFormSheet({required this.parentContext, required this.mode});

  final BuildContext parentContext;
  final DeliveryFormMode mode;

  @override
  State<_DeliveryFormSheet> createState() => _DeliveryFormSheetState();
}

class _DeliveryFormSheetState extends State<_DeliveryFormSheet> {
  final _commentController = TextEditingController();
  final _dateController = TextEditingController();
  final _timeController = TextEditingController();
  final List<XFile> _files = [];
  List<DeliveryTypeModel> _types = [];
  String? _typeId;
  DateTime? _date;
  TimeOfDay? _time;
  bool _loadingTypes = false;
  String? _error;

  bool get _needsType => widget.mode != DeliveryFormMode.markReceived;
  bool get _needsSchedule => widget.mode == DeliveryFormMode.expectDelivery;

  @override
  void initState() {
    super.initState();
    if (_needsType) _loadTypes();
  }

  @override
  void dispose() {
    _commentController.dispose();
    _dateController.dispose();
    _timeController.dispose();
    super.dispose();
  }

  Future<void> _loadTypes() async {
    setState(() => _loadingTypes = true);
    try {
      final types = await RepositoryProvider.of<DeliveryRepository>(widget.parentContext).getActiveDeliveryTypes();
      if (!mounted) return;
      setState(() {
        _types = types;
        _typeId = types.length == 1 ? types.first.id : null;
        _loadingTypes = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _loadingTypes = false);
    }
  }

  Future<void> _addPhoto() async {
    if (_files.length >= deliveryMaxFiles) {
      setState(() => _error = context.localizations.deliveryTooManyFiles);
      return;
    }
    final photo = await ImagePicker().pickImage(source: ImageSource.camera, imageQuality: 85);
    if (photo == null || !mounted) return;
    final length = await photo.length();
    if (!mounted) return;
    if (length > deliveryMaxFileMb * 1024 * 1024) {
      showErrorMessage(context: context, content: context.localizations.fileSizeLimit(deliveryMaxFileMb));
      return;
    }
    setState(() {
      _files.add(photo);
      _error = null;
    });
  }

  Future<void> _addFiles() async {
    final picked = await pickFiles(
      context: context,
      allowMultiple: true,
      maxFilesCount: deliveryMaxFiles,
      maxFileSizeMb: deliveryMaxFileMb,
      currentFileCount: _files.length,
      allowedExtensions: const ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'doc', 'docx'],
    );
    if (!mounted || picked.isEmpty) return;
    setState(() {
      _files.addAll(deliveryFilesFromPicker(picked));
      _error = null;
    });
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _time ?? TimeOfDay.now());
    if (picked == null || !mounted) return;
    setState(() {
      _time = picked;
      _timeController.text = picked.format(context);
    });
  }

  void _submit() {
    final l10n = context.localizations;
    final comment = _commentController.text.trim();
    if (_needsType && (_typeId == null || _typeId!.isEmpty)) {
      setState(() => _error = l10n.deliveryTypeRequired);
      return;
    }
    if (comment.isEmpty) {
      setState(() => _error = l10n.deliveryCommentRequired);
      return;
    }
    if (_files.isEmpty) {
      setState(() => _error = l10n.deliveryAttachmentRequired);
      return;
    }

    DateTime? expectedAt;
    if (_needsSchedule) {
      if (_date == null) {
        setState(() => _error = l10n.deliveryExpectedDateRequired);
        return;
      }
      if (_time == null) {
        setState(() => _error = l10n.deliveryExpectedClockRequired);
        return;
      }
      final timeZone = RepositoryProvider.of<CommonRepository>(widget.parentContext).getCompanyTimeZone();
      expectedAt = deliveryExpectedInstant(date: _date!, hour: _time!.hour, minute: _time!.minute, timeZone: timeZone);
      if (!deliveryInstantIsFuture(expectedAt, timeZone)) {
        setState(() => _error = l10n.deliveryExpectedPast);
        return;
      }
    }

    Navigator.of(context).pop(
      DeliveryFormResult(comment: comment, deliveryTypeId: _typeId, expectedAt: expectedAt, files: List.of(_files)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final languageCode = RepositoryProvider.of<CommonRepository>(widget.parentContext).getLanguageCode() ?? 'en';
    final title = switch (widget.mode) {
      DeliveryFormMode.reportReceived => l10n.deliveryReport,
      DeliveryFormMode.expectDelivery => l10n.deliveryExpect,
      DeliveryFormMode.markReceived => l10n.deliveryMarkReceived,
    };

    final now = DateTime.now();
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.medium, Spacing.large, Spacing.large),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: context.textTheme.titleMedium),
            const Gap(Spacing.small),
            Text(
              widget.mode == DeliveryFormMode.markReceived ? l10n.deliveryReceivedProofHint : l10n.deliveryProofRequired,
              style: context.textTheme.bodySmall,
            ),
            const Gap(Spacing.medium),
            if (_needsType) ...[
              if (_loadingTypes)
                const LinearProgressIndicator()
              else if (_types.isEmpty)
                Text(l10n.deliveryNoTypes)
              else
                InputFieldDecoration(
                  labelText: l10n.deliverySelectType,
                  child: CustomDropDown<String>(
                    items: _types.map((type) => type.id).toList(),
                    value: _typeId,
                    hintText: l10n.deliverySelectType,
                    itemModel: (id) {
                      if (id == null || id.isEmpty) return '';
                      return _types.where((type) => type.id == id).map((type) => type.titleFor(languageCode)).firstOrNull ?? '';
                    },
                    onChanged: (value) => setState(() => _typeId = value),
                  ),
                ),
              const Gap(Spacing.medium),
            ],
            if (_needsSchedule) ...[
              CommonDateFilterField(
                labelText: l10n.deliveryExpectedDate,
                controller: _dateController,
                hintText: l10n.deliveryExpectedDate,
                firstDate: DateTime(now.year, now.month, now.day),
                lastDate: DateTime(now.year + 1),
                onChanged: (value) => setState(() => _date = CommonDateFilterField.parseDate(value)),
                onClear: () => setState(() => _date = null),
              ),
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: l10n.deliveryExpectedClock,
                child: CommonTextField(
                  controller: _timeController,
                  readOnly: true,
                  hintText: l10n.deliveryExpectedClock,
                  suffixIcon: const Icon(Icons.schedule, size: 20),
                  onTap: _pickTime,
                ),
              ),
              const Gap(Spacing.medium),
            ],
            InputFieldDecoration(
              labelText: l10n.deliveryComment,
              child: CommonTextField(
                controller: _commentController,
                maxLines: 4,
                maxLength: 2000,
                hintText: l10n.deliveryCommentHint,
              ),
            ),
            const Gap(Spacing.medium),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _addPhoto,
                    icon: const Icon(Icons.photo_camera_outlined),
                    label: Text(l10n.deliveryTakePhoto),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _addFiles,
                    icon: const Icon(Icons.attach_file),
                    label: Text(l10n.deliveryUploadFile),
                  ),
                ),
              ],
            ),
            if (_files.isNotEmpty) ...[
              const Gap(Spacing.medium),
              BuildFileGrid(
                selectImageList: _files,
                showUploadFileButton: false,
                onAddMoreDocuments: () {},
                onRemoveFile: (index) => setState(() => _files.removeAt(index)),
                onDocumentTap: (_) {},
              ),
            ],
            if (_error != null) ...[
              const Gap(Spacing.small),
              Text(_error!, style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error)),
            ],
            const Gap(Spacing.medium),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    style: ElevatedButtonSecondaryStyle(context),
                    child: Text(l10n.cancel),
                  ),
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _submit,
                    style: ElevatedButtonPrimaryStyle(context),
                    child: Text(l10n.deliverySave),
                  ),
                ),
              ],
            ),
          ],
        ),
        ),
      ),
    );
  }
}

Future<String?> showDeliveryCommentDialog({
  required BuildContext context,
  required String title,
  required String hint,
  required bool requiredComment,
  required String saveLabel,
}) {
  return showDialog<String>(
    context: context,
    builder: (dialogContext) => _DeliveryCommentDialog(
      title: title,
      hint: hint,
      requiredComment: requiredComment,
      saveLabel: saveLabel,
    ),
  );
}

class _DeliveryCommentDialog extends StatefulWidget {
  const _DeliveryCommentDialog({
    required this.title,
    required this.hint,
    required this.requiredComment,
    required this.saveLabel,
  });

  final String title;
  final String hint;
  final bool requiredComment;
  final String saveLabel;

  @override
  State<_DeliveryCommentDialog> createState() => _DeliveryCommentDialogState();
}

class _DeliveryCommentDialogState extends State<_DeliveryCommentDialog> {
  final _controller = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final comment = _controller.text.trim();
    if (widget.requiredComment && comment.isEmpty) {
      setState(() => _error = context.localizations.deliveryHandlingRequired);
      return;
    }
    Navigator.of(context).pop(comment);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Dialog(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.medium),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.title, style: context.textTheme.titleLarge),
            const Gap(Spacing.large),
            CommonTextField(
              controller: _controller,
              maxLines: 4,
              maxLength: 2000,
              hintText: widget.hint,
              label: widget.requiredComment ? l10n.deliveryHandlingComment : l10n.deliveryOptionalComment,
            ),
            if (_error != null) ...[
              const Gap(Spacing.small),
              Text(_error!, style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error)),
            ],
            const Gap(Spacing.medium),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(l10n.cancel)),
                const Gap(Spacing.small),
                ElevatedButton(
                  onPressed: _submit,
                  style: ElevatedButtonPrimaryStyle(context, expanded: false),
                  child: Text(widget.saveLabel),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
