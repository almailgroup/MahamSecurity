import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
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
  late final TextEditingController _descriptionController;

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<AddInstructionCubit>().state;
    final isAdd = state.args?.moduleType == InstructionActionType.add.value;
    _titleController = TextEditingController(text: isAdd ? '' : widget.title);
    _descriptionController = TextEditingController(text: isAdd ? '' : widget.description);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return AutofillGroup(
      child: Column(
        children: [
          BlocSelector<AddInstructionCubit, AddInstructionState, ({SiteData? selectSite, List<SiteData> sitesList})>(
            selector: (state) => (selectSite: state.selectSite, sitesList: state.sitesList),
            builder: (context, state) {
              return CustomDropDown(
                key: ValueKey(state.sitesList.length),
                labelText: localizations.site,
                items:
                    state.sitesList
                        .where((e) => e.isActive == ActiveStatus.active.value)
                        .map((e) => (e.name ?? ''))
                        .toList(),
                value: state.selectSite?.name,
                onChanged: (value) {
                  SiteData data = state.sitesList.firstWhere((e) => e.name == value);
                  context.read<AddInstructionCubit>().onSiteChanged(data);
                },
                hintText: localizations.selectSite,
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddInstructionCubit, AddInstructionState, ExtraInput>(
            selector: (state) => state.title,
            builder: (context, description) {
              return CommonTextField(
                controller: _titleController,
                hintText: localizations.pleaseEnterTitle,
                inputFieldLabel: localizations.title,
                onChanged: (value) => context.read<AddInstructionCubit>().onTitleChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<AddInstructionCubit, AddInstructionState, ExtraInput>(
            selector: (state) => state.description,
            builder: (context, description) {
              return CommonTextField(
                controller: _descriptionController,
                hintText: localizations.pleaseEnterDescription,
                inputFieldLabel: localizations.description,
                onChanged: (value) => context.read<AddInstructionCubit>().onDescriptionChanged(value),
                errorText: description.displayError?.getErrorMessage(context),
                maxLength: 500,
                maxLines: 7,
              );
            },
          ),
        ],
      ),
    );
  }
}
