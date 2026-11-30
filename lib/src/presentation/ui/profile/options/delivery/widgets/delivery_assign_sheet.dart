import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/delivery_model.dart';
import 'package:security_saas/src/data/repository/delivery_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class DeliveryAssignResult {
  const DeliveryAssignResult({required this.toGuardId, this.comment = ''});

  final String toGuardId;
  final String comment;
}

Future<DeliveryAssignResult?> showDeliveryAssignSheet(BuildContext context, {required String deliveryId}) {
  return showModalBottomSheet<DeliveryAssignResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) => _DeliveryAssignSheet(parentContext: context, deliveryId: deliveryId),
  );
}

class _DeliveryAssignSheet extends StatefulWidget {
  const _DeliveryAssignSheet({required this.parentContext, required this.deliveryId});

  final BuildContext parentContext;
  final String deliveryId;

  @override
  State<_DeliveryAssignSheet> createState() => _DeliveryAssignSheetState();
}

class _DeliveryAssignSheetState extends State<_DeliveryAssignSheet> {
  final _commentController = TextEditingController();
  List<DeliveryPerson> _guards = [];
  String? _guardId;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadGuards();
  }

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  Future<void> _loadGuards() async {
    try {
      final guards = await RepositoryProvider.of<DeliveryRepository>(widget.parentContext).getAssignableGuards(
        deliveryId: widget.deliveryId,
      );
      if (!mounted) return;
      setState(() {
        _guards = guards.where((guard) => guard.id.isNotEmpty).toList();
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _guards = [];
        _loading = false;
      });
    }
  }

  void _submit() {
    final l10n = context.localizations;
    final guardId = _guardId;
    if (guardId == null || guardId.isEmpty) {
      setState(() => _error = l10n.deliveryTransferGuardRequired);
      return;
    }
    Navigator.of(context).pop(DeliveryAssignResult(toGuardId: guardId, comment: _commentController.text.trim()));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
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
              Text(l10n.deliveryTransferTitle, style: context.textTheme.titleMedium),
              const Gap(Spacing.small),
              Text(l10n.deliveryTransferHint, style: context.textTheme.bodySmall),
              const Gap(Spacing.medium),
              if (_loading)
                const LinearProgressIndicator()
              else if (_guards.isEmpty)
                Text(l10n.deliveryTransferNoGuards)
              else
                InputFieldDecoration(
                  labelText: l10n.deliveryGuard,
                  child: CustomDropDown<String>(
                    items: _guards.map((guard) => guard.id).toList(),
                    value: _guardId,
                    hintText: l10n.deliveryGuard,
                    enableSearch: true,
                    itemModel: (id) {
                      if (id == null || id.isEmpty) return '';
                      return _guards.where((guard) => guard.id == id).map((guard) => guard.name).firstOrNull ?? '';
                    },
                    onChanged: (value) => setState(() {
                      _guardId = value;
                      _error = null;
                    }),
                  ),
                ),
              const Gap(Spacing.medium),
              InputFieldDecoration(
                labelText: l10n.deliveryOptionalComment,
                child: CommonTextField(
                  controller: _commentController,
                  maxLines: 4,
                  maxLength: 2000,
                  hintText: l10n.deliveryCommentHint,
                ),
              ),
              if (_error != null) ...[
                const Gap(Spacing.small),
                Text(_error!, style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.error)),
              ],
              const Gap(Spacing.large),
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
                      onPressed: _guards.isEmpty ? null : _submit,
                      style: ElevatedButtonPrimaryStyle(context),
                      child: Text(l10n.deliveryTransfer),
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
