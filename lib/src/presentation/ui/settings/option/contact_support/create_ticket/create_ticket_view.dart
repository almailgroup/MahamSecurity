import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class CreateTicketView extends StatelessWidget {
  const CreateTicketView({super.key});

  void _onStatusChanged(BuildContext context, TicketConversationState state) {
    if (state.progressStatus case ProgressStatusSuccess<bool>()) {
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => TicketConversationCubit(
            supportRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            userRepository: RepositoryProvider.of(context),
            environment: DependencyHelper.instance.get(),
            socketClientService: DependencyHelper.instance.get(),
            localStorageService: DependencyHelper.instance.get(),
          ),
      child: BlocListener<TicketConversationCubit, TicketConversationState>(
        listener: _onStatusChanged,
        listenWhen: (previous, current) => previous.progressStatus != current.progressStatus,
        child: const _CreateTicketView(),
      ),
    );
  }
}

class _CreateTicketView extends StatefulWidget {
  const _CreateTicketView();

  @override
  State<_CreateTicketView> createState() => _CreateTicketViewState();
}

class _CreateTicketViewState extends State<_CreateTicketView> {
  late final TicketConversationCubit cubit = BlocProvider.of(context);
  final TextEditingController titleController = TextEditingController();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).createNewTicket),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<TicketConversationCubit, TicketConversationState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  isValid
                      ? () {
                        cubit.onCreateTicket(subject: titleController.text);
                        // cubit.submitSupportTicket
                      }
                      : null,
              child: Text(
                AppLocalizations.of(context).submit,
                style: context.textTheme.bodyMedium?.copyWith(
                  color: context.colorScheme.onPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            );
          },
        ),
      ),
      body: _CreateTicketContent(titleController: titleController, messageController: cubit.messageController),
    );
  }
}

class _CreateTicketContent extends StatefulWidget {
  final TextEditingController titleController;
  final TextEditingController messageController;

  const _CreateTicketContent({required this.titleController, required this.messageController});

  @override
  State<_CreateTicketContent> createState() => _CreateTicketContentState();
}

class _CreateTicketContentState extends State<_CreateTicketContent> {
  late final TicketConversationCubit cubit = BlocProvider.of(context);

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<TicketConversationCubit, TicketConversationState>(
      builder: (context, state) {
        return Padding(
          padding: PaddingValue.large,
          child: Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: 640,
              child: CustomScrollView(
                shrinkWrap: true,
                slivers: [
                  SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(AppLocalizations.of(context).ticketTitle),
                        const Gap(Spacing.medium),
                        BlocSelector<TicketConversationCubit, TicketConversationState, ExtraInput>(
                          selector: (state) => state.title,
                          builder: (context, title) {
                            return CommonTextField(
                              controller: widget.titleController,
                              hintText: AppLocalizations.of(context).pleaseEnterTicketTitle,
                              textInputAction: TextInputAction.next,
                              maxLength: 100,
                              onChanged: (p0) => cubit.titleOnChange(p0),
                              errorText: title.getErrorMessage(context),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Gap(Spacing.normal),
                        Text(AppLocalizations.of(context).writeMessage),
                        const Gap(Spacing.medium),
                        BlocSelector<TicketConversationCubit, TicketConversationState, ExtraInput>(
                          selector: (state) => state.subTitle,
                          builder: (context, subTitle) {
                            return CommonTextField(
                              textInputAction: TextInputAction.done,
                              controller: widget.messageController,
                              hintText: AppLocalizations.of(context).pleaseEnterMessageHere,
                              maxLines: 8,
                              maxLength: 500,
                              onChanged: (p0) => cubit.subTitleOnChange(p0),
                              errorText: subTitle.getErrorMessage(context),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SliverGap(Spacing.large),
                  if (state.filePathList.isNotEmpty) ...[
                    const BuildFileGrid(),
                  ] else ...[
                    UploadFileButton(
                      onSubmitPressed: () {
                        storagePermission(context, () async {
                          List<dynamic>? files = await pickFiles(
                            context: context,
                            allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'mp4', 'mov', 'mkv'],
                            allowMultiple: true,
                            maxFilesCount: 5,
                            maxFileSizeMb: 30,
                            currentFileCount: state.filePathList.length,
                          );
                          if (context.mounted && (files).isNotEmpty) {
                            context.read<TicketConversationCubit>().addToFiles(files);
                            FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                          }
                        });
                      },
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class BuildFileGrid extends StatelessWidget {
  const BuildFileGrid({super.key});

  @override
  Widget build(BuildContext context) {
    late final TicketConversationCubit cubit = BlocProvider.of(context);
    final colorScheme = context.colorScheme;

    return BlocBuilder<TicketConversationCubit, TicketConversationState>(
      builder: (context, state) {
        return SliverGrid.builder(
          itemCount: state.filePathList.length >= 5 ? 5 : state.filePathList.length + 1,
          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
            maxCrossAxisExtent: 150,
            crossAxisSpacing: 16,
            mainAxisSpacing: 16,
            childAspectRatio: 1,
          ),
          itemBuilder: (context, index) {
            if (index == state.filePathList.length && state.filePathList.length < 5) {
              return AddMoreFileButton(
                onSubmitPressed: () {
                  storagePermission(context, () async {
                    List<dynamic>? files = await pickFiles(
                      context: context,
                      allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'mp4', 'mov', 'mkv'],
                      allowMultiple: true,
                      maxFilesCount: 5,
                      maxFileSizeMb: 30,
                      currentFileCount: state.filePathList.length,
                    );
                    if (context.mounted && (files).isNotEmpty) {
                      context.read<TicketConversationCubit>().addToFiles(files);
                      FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                    }
                  });
                },
              );
            }
            final filePath = state.filePathList[index].path;
            bool hasImage = (filePath as String).isImage;
            bool hasVideo = (filePath).isVideo;

            return Material(
              borderRadius: ShapeBorderRadius.normal,
              child: Stack(
                children: [
                  if (hasImage) ...[
                    ClipRRect(
                      borderRadius: ShapeBorderRadius.normal,
                      child: Image.file(
                        File(filePath),
                        width: context.width,
                        height: context.height,
                        fit: BoxFit.cover,
                      ),
                    ),
                  ] else if (hasVideo) ...[
                    Container(
                      padding: PaddingValue.small,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        border: Border.all(color: context.colorScheme.onSurfaceVariant),
                        borderRadius: ShapeBorderRadius.medium,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          SvgImageFromAsset(
                            SvgIcons.playFilled,
                            color: context.colorScheme.primary,
                            width: 30,
                            height: 30,
                          ),
                          const Gap(Spacing.small),
                          Flexible(child: Text(filePath.split('/').last, maxLines: 1, overflow: TextOverflow.ellipsis)),
                        ],
                      ),
                    ),
                  ] else ...[
                    PickedPdfView(filePath: filePath),
                  ],
                  Positioned(
                    right: 4,
                    top: 4,
                    child: InkWell(
                      borderRadius: ShapeBorderRadius.normal,
                      onTap: () {
                        cubit.removeImage(index);
                      },
                      child: Container(
                        padding: const EdgeInsets.all(2),
                        decoration: BoxDecoration(shape: BoxShape.circle, color: colorScheme.onPrimary),
                        child: Icon(Icons.clear, size: 16, color: colorScheme.onSurface),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}

class AddMoreFileButton extends StatelessWidget {
  final VoidCallback onSubmitPressed;

  const AddMoreFileButton({super.key, required this.onSubmitPressed});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: ShapeBorderRadius.normal,
      onTap: onSubmitPressed,
      child: Container(
        padding: PaddingValue.small,
        decoration: BoxDecoration(
          borderRadius: ShapeBorderRadius.normal,
          color: context.theme.colorScheme.surfaceContainerHighest,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SvgImageFromAsset.square(
              size: 30,
              SvgIcons.imageUpload,
              fit: BoxFit.cover,
              color: context.colorScheme.onSurface,
            ),
            const Gap(Spacing.small),
            Text(AppLocalizations.of(context).uploadFile, maxLines: 2, overflow: TextOverflow.ellipsis),
          ],
        ),
      ),
    );
  }
}

class UploadFileButton extends StatelessWidget {
  final VoidCallback onSubmitPressed;

  const UploadFileButton({super.key, required this.onSubmitPressed});

  @override
  Widget build(BuildContext context) {
    return SliverToBoxAdapter(
      child: ListTile(
        tileColor: context.colorScheme.surface,
        onTap: onSubmitPressed,
        shape: OutlineInputBorder(
          borderSide: BorderSide(color: context.colorScheme.outline),
          borderRadius: ShapeBorderRadius.small,
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
        leading: SvgImageFromAsset(SvgIcons.icnPdfUpload, color: context.colorScheme.primary),
        title: Text(
          AppLocalizations.of(context).uploadFile,
          style: context.textTheme.bodyMedium?.copyWith(fontSize: 16),
        ),
        subtitle: Padding(
          padding: const EdgeInsetsDirectional.only(top: Spacing.xSmall),
          child: Text(
            AppLocalizations.of(context).uploadPdfJpegPngJpgWebpMp4MovOrMkv,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
          ),
        ),
      ),
    );
  }
}
