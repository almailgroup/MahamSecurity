import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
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
  bool isLoading = true;

  @override
  void initState() {
    // TODO: implement initState
    Future.delayed(const Duration(seconds: 1), () {
      if (mounted) {
        setState(() {
          isLoading = false;
        });
      }
    });
    super.initState();
  }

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
                  '/home/profile/mark-or-note/add-mark-or-note',
                  extra: AddMarkOrNoteArgs(moduleType: NotesType.add.value),
                );
              },
              child: const SvgImageFromAsset(SvgIcons.icnAddCircle),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child:
            isLoading
                ? ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 5,
                  itemBuilder: (context, index) => const _MarkOrNoteShimmer(),
                  separatorBuilder: (context, index) => const Gap(Spacing.large),
                )
                : ListView.separated(
                  padding: PaddingValue.large,
                  shrinkWrap: true,
                  itemCount: 5,
                  itemBuilder: (context, index) {
                    return MarkOrNoteContainer(
                      onTapEdit: () {
                        onEditMarkOrNote(
                          context,
                          onTap:
                              () {
                                context.pop();
                                context.push(
                                '/home/profile/mark-or-note/add-mark-or-note',
                                extra: AddMarkOrNoteArgs(
                                  moduleType: NotesType.edit.value,
                                  title: 'Guards to Report',
                                  description: "It's a key tool for guards to report unusual events, routine checks.",
                                  date: '15-11-2025',
                                ),
                              );
                              },
                        );
                      },
                      onTapDelete: () {
                        onDeleteMarkOrNote(
                          context,
                          onTap: () {
                            context.pop();
                          },
                        );
                      },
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

class _MarkOrNoteShimmer extends StatelessWidget {
  const _MarkOrNoteShimmer();

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.medium,
        color: colorScheme.surfaceContainerHighest.applyOpacity(0.7),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.1)),
      ),
      child: const Column(
        children: [
          Padding(
            padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                IconShimmer(size: 28),
                Gap(Spacing.small),
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [Expanded(child: TextShimmer()), Gap(Spacing.xSmall), TextShimmer(width: 60)],
                      ),
                      Gap(Spacing.xSmall),
                      TextShimmer(width: 200),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Gap(Spacing.small),
          CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              Expanded(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(child: TextShimmer(width: 40)),
                ),
              ),
              SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(child: TextShimmer(width: 50)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
