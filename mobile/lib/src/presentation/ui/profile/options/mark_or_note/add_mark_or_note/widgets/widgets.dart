import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/add_mark_or_note/logic/add_mark_or_note_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/add_mark_or_note/logic/add_mark_or_note_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

class AddMarkNoteFrom extends StatefulWidget {
  final String title;
  final String description;
  final String date;

  const AddMarkNoteFrom({super.key, required this.title, required this.description, required this.date});

  @override
  State<AddMarkNoteFrom> createState() => _AddMarkNoteFromState();
}

class _AddMarkNoteFromState extends State<AddMarkNoteFrom> {
  late final TextEditingController _titleController;
  late final TextEditingController _descriptionController;
  late final TextEditingController _dateController;

  @override
  void dispose() {
    _titleController.dispose();
    _descriptionController.dispose();
    _dateController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    final state = context.read<AddMarkOrNoteCubit>().state;
    _titleController = TextEditingController(text: state.moduleType == NotesType.add.value ? '' : widget.title);
    _descriptionController = TextEditingController(
      text: state.moduleType == NotesType.add.value ? '' : widget.description,
    );
    _dateController = TextEditingController(text: state.moduleType == NotesType.add.value ? '' : widget.date);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return AutofillGroup(
      child: Column(
        children: [
          InputFieldDecoration(
            labelText: l10n.title,
            child: BlocSelector<AddMarkOrNoteCubit, AddMarkOrNoteState, ExtraInput>(
              selector: (state) => state.title,
              builder: (context, title) {
                return CommonTextField(
                  controller: _titleController,
                  hintText: l10n.pleaseEnterTitle,
                  onChanged: (value) => context.read<AddMarkOrNoteCubit>().onTitleChanged(value),
                  errorText: title.getErrorMessage(context),
                );
              },
            ),
          ),
          const Gap(Spacing.medium),
          InputFieldDecoration(
            labelText: l10n.description,
            child: BlocSelector<AddMarkOrNoteCubit, AddMarkOrNoteState, ExtraInput>(
              selector: (state) => state.description,
              builder: (context, description) {
                return CommonTextField(
                  controller: _descriptionController,
                  hintText: l10n.pleaseEnterDescription,
                  maxLines: 5,
                  onChanged: (value) => context.read<AddMarkOrNoteCubit>().onDescriptionChanged(value),
                  errorText: description.getErrorMessage(context),
                  maxLength: 500,
                );
              },
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.date,
            child: BlocSelector<AddMarkOrNoteCubit, AddMarkOrNoteState, ExtraInput>(
              selector: (state) => state.date,
              builder: (context, date) {
                return CommonTextField(
                  controller: _dateController,
                  hintText: l10n.pleaseSelectDate,
                  suffixIcon: SvgImageFromAsset.square(SvgIcons.icnCalendar, color: context.colorScheme.onSurface),
                  readOnly: true,
                  onTap: () => onDateTimePickerOpen(_dateController, context, timezone),
                  errorText: date.getErrorMessage(context),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

Future<String> onDateTimePickerOpen(TextEditingController dateController, BuildContext context, String timezone) async {
  DateTime currentDateTime = getTimezoneCurrentDate(timezone);
  DateTime initialDate;
  if (dateController.text.isNotEmpty) {
    try {
      initialDate = DateFormat('yyyy-MM-dd').parse(dateController.text);
    } catch (_) {
      initialDate = currentDateTime;
    }
  } else {
    initialDate = currentDateTime;
  }
  await showDatePicker(
    context: context,
    initialDate: initialDate,
    firstDate: DateTime(2000),
    lastDate: currentDateTime,
    initialDatePickerMode: DatePickerMode.day,
  ).then((value) {
    if (value != null) {
      dateController.text = value.convertUtcToZone(timezone, 'yyyy-MM-dd');
      if (context.mounted) {
        context.read<AddMarkOrNoteCubit>().onDateChanged(dateController.text);
      }
    }
    return '';
  });
  return '';
}
