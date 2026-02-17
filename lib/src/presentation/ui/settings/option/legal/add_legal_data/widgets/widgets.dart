import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill/flutter_quill.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/components/common_quill_editor.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddLegalDataForm extends StatefulWidget {
  final LegalDataRequest args;

  const AddLegalDataForm({super.key, required this.args});

  @override
  State<AddLegalDataForm> createState() => _AddLegalDataFormState();
}

class _AddLegalDataFormState extends State<AddLegalDataForm> {
  late final FocusNode _legalDataFocusNode;

  @override
  void dispose() {
    _legalDataFocusNode.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final cubit = context.read<AddLegalDataCubit>();
    cubit.setQuillControllerListener();
    _legalDataFocusNode = FocusNode();
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final title = switch (widget.args.type) {
      final type when type == LegalData.privacyPolicy.value => localizations.privacyPolicy,
      final type when type == LegalData.termsAndConditions.value => localizations.termsAndConditions,
      final type when type == LegalData.endUserLicense.value => localizations.endUserLicense,
      _ => localizations.privacyPolicy,
    };

    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: localizations.describeYourLegalData,
            child:
                BlocSelector<
                  AddLegalDataCubit,
                  AddLegalDataState,
                  ({ExtraInput legalData, quill.QuillController quillController})
                >(
                  selector: (state) => (legalData: state.legalData, quillController: state.legalDataQuillController),
                  builder: (context, value) {
                    final hasError = (value.legalData.getErrorMessage(context) ?? '').isNotEmpty;
                    return CommonQuillEditor(
                      heightFraction: 0.32,
                      controller: value.quillController,
                      focusNode: _legalDataFocusNode,
                      placeholder: localizations.pleaseEnterYourTitle(title),
                      hasError: hasError,
                      errorText: value.legalData.getErrorMessage(context),
                      linkActionPickerDelegate: (ctx, link, node) async {
                        final shouldLaunch = await showDialog<bool>(
                          context: ctx,
                          builder: (_) => AlertDialog(
                            title: Text(ctx.localizations.openLink),
                            content: Text(link),
                            actions: [
                              TextButton(onPressed: () => ctx.pop(false), child: Text(ctx.localizations.cancel)),
                              TextButton(onPressed: () => ctx.pop(true), child: Text(ctx.localizations.openLink)),
                            ],
                          ),
                        );
                        return shouldLaunch == true ? LinkMenuAction.launch : LinkMenuAction.none;
                      },
                    );
                  },
                ),
          ),
        ],
      ),
    );
  }
}
