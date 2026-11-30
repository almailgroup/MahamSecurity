import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_quill_editor.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/logic/add_instruction_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/logic/add_instruction_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

enum InstructionActionType {
  add('Add'),
  edit('Edit');

  final String? value;

  const InstructionActionType(this.value);
}

class AddInstructionArgs {
  final String? instructionId;
  final String? site;
  final String? title;
  final String? description;
  final String? moduleType;

  const AddInstructionArgs({this.instructionId, this.site, this.title, this.description, this.moduleType});

  Map<String, dynamic> toMap() {
    return {
      'instructionId': instructionId,
      'site': site,
      'title': title,
      'description': description,
      'moduleType': moduleType,
    };
  }

  factory AddInstructionArgs.fromMap(Map<String, dynamic> map) {
    return AddInstructionArgs(
      instructionId: map['instructionId'] as String,
      site: map['site'] as String,
      title: map['title'] as String,
      description: map['description'] as String,
      moduleType: map['moduleType'] as String,
    );
  }
}

class AddInstructionForm extends StatefulWidget {
  final String title;
  final String description;

  const AddInstructionForm({super.key, required this.title, required this.description});

  @override
  State<AddInstructionForm> createState() => _AddInstructionFormState();
}

class _AddInstructionFormState extends State<AddInstructionForm> {
  late final TextEditingController _titleController;

  late final FocusNode _descriptionFocusNode;
  late final StreamSubscription<dynamic> _quillListener;

  quill.QuillController _initQuillControllerFromRaw(String? rawHtml) {
    try {
      // Try converting HTML to Delta
      final delta = HtmlToDelta().convert(rawHtml ?? '', transformTableAsEmbed: false);
      final document = quill.Document.fromDelta(delta);
      return quill.QuillController(document: document, selection: const TextSelection.collapsed(offset: 0));
    } catch (_) {
      // Fallback to plain text if HTML parsing fails
      final document = quill.Document()..insert(0, rawHtml ?? '');
      return quill.QuillController(document: document, selection: const TextSelection.collapsed(offset: 0));
    }
  }

  @override
  void initState() {
    super.initState();

    final state = context.read<AddInstructionCubit>().state;
    final isAdd = state.args?.moduleType == InstructionActionType.add.value;
    final cubit = context.read<AddInstructionCubit>();

    _titleController = TextEditingController(text: isAdd ? '' : widget.title);
    _descriptionFocusNode = FocusNode();

    final rawDescription = isAdd ? '' : widget.description;
    final controller = _initQuillControllerFromRaw(rawDescription);
    cubit.initializeController(controller);
    _quillListener = controller.changes.listen((event) {
      final text = controller.document.toPlainText().trim();
      if (mounted) {
        cubit.onDescriptionChanged(text);
      }
    });
  }

  @override
  void dispose() {
    _quillListener.cancel();
    _titleController.dispose();
    _descriptionFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userType = context.select<UserProfileBloc, UserType?>((value) {
      final userData = value.state.data;
      return UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    });
    final showSitePicker = userType?.showsSiteFilterInLists ?? false;

    return AutofillGroup(
      child: Column(
        children: [
          if (showSitePicker) ...[
            BlocSelector<AddInstructionCubit, AddInstructionState, ({SiteData? selectSite, List<SiteData> sitesList})>(
              selector: (state) => (selectSite: state.selectSite, sitesList: state.sitesList),
              builder: (context, state) {
                return CustomDropDown(
                  key: ValueKey(state.sitesList.length),
                  labelText: localizations.site,
                  dropDownPadding: false,
                  isReadOnly:
                      context.read<AddInstructionCubit>().state.args?.moduleType == InstructionActionType.edit.value,
                  items: state.sitesList
                      .where((e) => e.isActive == ActiveStatus.active.value)
                      .map((e) => e.nameWithEmail)
                      .toList(),
                  value: state.selectSite?.nameWithEmail,
                  onChanged: (value) {
                    SiteData data = state.sitesList.firstWhere(
                      (e) => ((e.nameWithEmail == value || e.name == value) && e.isActive == ActiveStatus.active.value),
                    );
                    context.read<AddInstructionCubit>().onSiteChanged(data);
                  },
                  hintText: localizations.selectSite,
                );
              },
            ),
            const Gap(Spacing.medium),
          ],
          InputFieldDecoration(
            labelText: localizations.title,
            child: BlocSelector<AddInstructionCubit, AddInstructionState, ExtraInput>(
              selector: (state) => state.title,
              builder: (context, description) {
                return CommonTextField(
                  controller: _titleController,
                  hintText: localizations.pleaseEnterTitle,
                  onChanged: (value) => context.read<AddInstructionCubit>().onTitleChanged(value),
                  errorText: description.getErrorMessage(context),
                );
              },
            ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: localizations.instruction,
            child:
                BlocSelector<
                  AddInstructionCubit,
                  AddInstructionState,
                  ({ExtraInput description, quill.QuillController quillController})
                >(
                  selector: (state) =>
                      (description: state.description, quillController: state.instructionQuillController),
                  builder: (context, value) {
                    final hasError = (value.description.getErrorMessage(context) ?? '').isNotEmpty;
                    return CommonQuillEditor(
                      controller: value.quillController,
                      focusNode: _descriptionFocusNode,
                      placeholder: localizations.pleaseEnterTheInstructions,
                      hasError: hasError,
                      errorText: value.description.getErrorMessage(context),
                    );
                  },
                ),
          ),
        ],
      ),
    );
  }
}
