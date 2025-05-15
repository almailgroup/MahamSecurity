import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/widgets/widgets.dart';
import 'add_mark_or_note/add_mark_or_note_view.dart';
import 'logic/mark_or_note_bloc.dart';

class MarkOrNoteView extends StatelessWidget {
  const MarkOrNoteView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => MarkOrNoteBloc(), child: const _MarkOrNoteView());
  }
}

class _MarkOrNoteView extends StatefulWidget {
  const _MarkOrNoteView();

  @override
  State<_MarkOrNoteView> createState() => _MarkOrNoteViewState();
}

class _MarkOrNoteViewState extends State<_MarkOrNoteView> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(
        title: AppLocalizations.of(context).markOrNote,
        action: [
          Padding(
            padding: const EdgeInsetsDirectional.only(end: Spacing.large),
            child: GestureDetector(
              onTap: () {
                context.push(
                  '/main_view/home_view/profile_view/mark_or_note/add_mark_or_note',
                  extra: AddMarkOrNoteArgs(moduleType: NotesType.add.value),
                );
              },
              child: const SvgImageFromAsset(SvgIcons.icnAddCircle),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView.separated(
          padding: PaddingValue.large,
          shrinkWrap: true,
          itemCount: 5,
          itemBuilder: (context, index) {
            return MarkOrNoteContainer(
              onTapEdit: () {
                context.push(
                  '/main_view/home_view/profile_view/mark_or_note/add_mark_or_note',
                  extra: AddMarkOrNoteArgs(
                    moduleType: NotesType.edit.value,
                    title: 'Guards to Report',
                    description: "It's a key tool for guards to report unusual events, routine checks.",
                    date: '15-11-2025',
                  ),
                );
              },
              onTapDelete: () {},
              title: 'Guards to Report',
              description: "It's a key tool for guards to report unusual events, routine checks.",
              date: '15-11-2025',
            );
          },
          separatorBuilder: (context, index) => const Gap(Spacing.large),
        ),
      ),
    );
  }
}
