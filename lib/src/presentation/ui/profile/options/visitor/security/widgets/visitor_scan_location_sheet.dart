import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_bloc.dart';

Future<VisitorData?> showVisitorScanLocationSheet(
  BuildContext context, {
  required String visitorId,
}) {
  return showModalBottomSheet<VisitorData>(
    context: context,
    isScrollControlled: true,
    useSafeArea: false,
    builder: (sheetContext) => _VisitorScanLocationSheet(
      parentContext: context,
      visitorId: visitorId,
    ),
  );
}

class _VisitorScanLocationSheet extends StatefulWidget {
  const _VisitorScanLocationSheet({required this.parentContext, required this.visitorId});

  final BuildContext parentContext;
  final String visitorId;

  @override
  State<_VisitorScanLocationSheet> createState() => _VisitorScanLocationSheetState();
}

class _VisitorScanLocationSheetState extends State<_VisitorScanLocationSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _locationController;
  late final TextEditingController _visitorIdController;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _locationController = TextEditingController();
    _visitorIdController = TextEditingController(text: widget.visitorId);
  }

  @override
  void dispose() {
    _locationController.dispose();
    _visitorIdController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_isSubmitting) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() => _isSubmitting = true);
    final visitorData = await widget.parentContext.read<VisitorListBloc>().scanVisitor(
      visitorId: widget.visitorId,
      location: _locationController.text.trim(),
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);
    if (visitorData != null) {
      Navigator.of(context).pop(visitorData);
    }
  }

  void _cancel() {
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return SafeArea(
      top: false,
      child: Padding(
        padding: EdgeInsets.only(bottom: bottomInset),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  l10n.visitorScanConfirmTitle,
                  style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                ),
                const Gap(Spacing.large),
                InputFieldDecoration(
                  labelText: '${l10n.visitorIdLabel} (${l10n.optional})',
                  child: CommonTextField(
                    controller: _visitorIdController,
                    readOnly: true,
                    enabled: false,
                  ),
                ),
                const Gap(Spacing.medium),
                InputFieldDecoration(
                  labelText: '${l10n.location} *',
                  child: CommonTextField(
                    controller: _locationController,
                    hintText: l10n.enterVisitorLocation,
                    textInputAction: TextInputAction.done,
                    onFieldSubmitted: (_) => _submit(),
                    validator: (value) {
                      if (value == null || value.trim().isEmpty) {
                        return l10n.locationRequired;
                      }
                      return null;
                    },
                  ),
                ),
                const Gap(Spacing.large),
                Row(
                  spacing: Spacing.small,
                  children: [
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _isSubmitting ? null : _cancel,
                        style: ElevatedButtonSecondaryStyle(context),
                        child: Text(l10n.cancel),
                      ),
                    ),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: _isSubmitting ? null : _submit,
                        style: ElevatedButtonPrimaryStyle(context),
                        child: _isSubmitting
                            ? const LoadingIndicator(size: 20)
                            : Text(l10n.submit),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
