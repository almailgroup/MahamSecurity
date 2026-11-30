import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_cached_pdfview/flutter_cached_pdfview.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/image_video_carousel_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_state.dart';

class MessageView extends StatelessWidget {
  final TicketListModel supportMessage;
  final List<TicketListModel> messageList;
  final int index;
  final bool isUser;
  final String videoBaseUrl;

  const MessageView({
    super.key,
    required this.supportMessage,
    required this.messageList,
    required this.index,
    required this.isUser,
    required this.videoBaseUrl,
  });

  @override
  Widget build(BuildContext context) {
    String message = supportMessage.message ?? '';
    List<String> mediaMessage = supportMessage.mediaMessage ?? [];
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    DateTime date = supportMessage.createdAt!.toCompanyTimeZone(timezone);
    String formattedDate = DateFormat('hh:mm a').format(date);
    bool showDateHeader = false;

    if (index == messageList.length - 1 ||
        DateFormat('yyyy-MM-dd').format(supportMessage.createdAt!) !=
            DateFormat('yyyy-MM-dd').format(messageList[index + 1].createdAt!)) {
      showDateHeader = true;
    }

    final senderName = supportMessage.userData?.name;
    final senderProfileImage = supportMessage.userData?.profileImage;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: isUser ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      children: [
        if (showDateHeader) ...[
          Column(
            children: [
              DateHeaderView(
                key: ValueKey('date_header_${supportMessage.createdAt}'),
                dateTime: supportMessage.createdAt!,
              ),
              const Gap(Spacing.xSmall),
            ],
          ),
        ],
        Row(
          mainAxisAlignment: isUser ? MainAxisAlignment.end : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (!isUser) ...[
              SenderAvatarView(profileImage: senderProfileImage, name: senderName),
              const Gap(Spacing.small),
            ],
            Flexible(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: isUser ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                children: [
                  if (message.isNotEmpty)
                    TextMessageView(message: message, isUser: isUser, formattedDate: formattedDate),
                  if (message.isNotEmpty && mediaMessage.isNotEmpty) const Gap(Spacing.medium),
                  if (mediaMessage.isNotEmpty)
                    ListView.separated(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: supportMessage.mediaMessage?.length ?? 0,
                      separatorBuilder: (context, index) {
                        return const Gap(Spacing.medium);
                      },
                      itemBuilder: (context, index) {
                        final mediaMessage = supportMessage.mediaMessage?[index] ?? '';

                        return MouseRegion(
                          cursor: SystemMouseCursors.click,
                          child: GestureDetector(
                            onTap: () {
                              onTapFile(mediaMessage: mediaMessage, context: context, videoBaseUrl: videoBaseUrl);
                            },
                            child: mediaMessage.isImage
                                ? ImageMessageView(image: mediaMessage, isUser: isUser, formattedDate: formattedDate)
                                : mediaMessage.isVideo
                                ? Container(
                                    margin: isUser
                                        ? const EdgeInsetsDirectional.only(start: 100)
                                        : const EdgeInsetsDirectional.only(end: 100),
                                    padding: const EdgeInsetsDirectional.all(Spacing.small),
                                    decoration: BoxDecoration(
                                      color: isUser
                                          ? context.colorScheme.primary
                                          : context.colorScheme.primary.withValues(alpha: .9),
                                      borderRadius: ShapeBorderRadius.small,
                                    ),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        Row(
                                          children: [
                                            const SvgImageFromAsset(SvgIcons.icnPlayFill),
                                            const Gap(Spacing.small),
                                            Expanded(
                                              child: Text(
                                                mediaMessage.split('/').last,
                                                style: TextStyle(color: context.colorScheme.onPrimary),
                                              ),
                                            ),
                                          ],
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.only(top: Spacing.xSmall, right: Spacing.small),
                                          child: Text(
                                            formattedDate,
                                            style: context.textTheme.labelSmall?.copyWith(
                                              color: context.colorScheme.onPrimary,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  )
                                : PdfMessageView(
                                    isUser: isUser,
                                    mediaMessage: mediaMessage,
                                    formattedDate: formattedDate,
                                  ),
                          ),
                        );
                      },
                    ),
                ],
              ),
            ),
            if (isUser) ...[
              const Gap(Spacing.small),
              SenderAvatarView(profileImage: senderProfileImage, name: senderName),
            ],
          ],
        ),
        const Gap(Spacing.xSmall),
      ],
    );
  }
}

class SenderAvatarView extends StatelessWidget {
  final String? profileImage;
  final String? name;
  final double size;

  const SenderAvatarView({super.key, this.profileImage, this.name, this.size = 32});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final baseUrl = context.read<TicketConversationCubit>().environment.imageBaseUrl;
    final initial = name?.trim().isNotEmpty ?? false ? name!.trim()[0].toUpperCase() : '';

    Widget placeholder(BuildContext context) => Container(
      alignment: Alignment.center,
      color: colorScheme.primary.applyOpacity(0.15),
      child: Text(
        initial,
        style: context.textTheme.labelMedium?.copyWith(color: colorScheme.primary, fontWeight: FontWeight.w700),
      ),
    );

    return Container(
      height: size,
      width: size,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: profileImage.isNullOrEmpty
          ? placeholder(context)
          : NetworkImageBuilder(
              imageUrl: '$baseUrl$profileImage',
              height: size,
              width: size,
              fit: BoxFit.cover,
              shape: BoxShape.circle,
              placeholderBuilder: placeholder,
            ),
    );
  }
}

class TextMessageView extends StatelessWidget {
  final String message;
  final bool isUser;
  final String formattedDate;

  const TextMessageView({super.key, required this.message, required this.isUser, required this.formattedDate});

  @override
  Widget build(BuildContext context) {
    final theme = context.textTheme;
    final colorScheme = context.colorScheme;

    return Container(
      constraints: BoxConstraints(maxWidth: context.width * 0.8),
      padding: const EdgeInsetsDirectional.symmetric(vertical: Spacing.small, horizontal: Spacing.medium),
      decoration: BoxDecoration(
        color: isUser ? colorScheme.primary : colorScheme.primary.withValues(alpha: .9),
        borderRadius: isUser
            ? const BorderRadiusDirectional.only(
                topStart: RadiusValues.large,
                topEnd: RadiusValues.large,
                bottomStart: RadiusValues.large,
              )
            : const BorderRadiusDirectional.only(
                topStart: RadiusValues.large,
                topEnd: RadiusValues.large,
                bottomEnd: RadiusValues.large,
              ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Flexible(
            child: Padding(
              padding: const EdgeInsets.only(bottom: Spacing.xSmall),
              child: Text(message, style: theme.bodyMedium?.copyWith(color: context.colorScheme.onPrimary)),
            ),
          ),
          const Gap(Spacing.small),
          Text(formattedDate, style: theme.labelSmall?.copyWith(color: colorScheme.onPrimary)),
        ],
      ),
    );
  }
}

class ImageMessageView extends StatelessWidget {
  final String image;
  final bool isUser;
  final String formattedDate;
  final bool isVideoIcon;

  const ImageMessageView({
    super.key,
    required this.image,
    required this.isUser,
    required this.formattedDate,
    this.isVideoIcon = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = context.textTheme;
    final colorScheme = context.colorScheme;
    final url = context.read<TicketConversationCubit>().environment.imageBaseUrl;
    return Container(
      margin: isUser ? const EdgeInsetsDirectional.only(start: 100) : const EdgeInsetsDirectional.only(end: 100),
      padding: const EdgeInsetsDirectional.all(Spacing.xSmall),
      decoration: BoxDecoration(color: colorScheme.primary, borderRadius: ShapeBorderRadius.large),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              ClipRRect(
                borderRadius: const BorderRadiusDirectional.all(RadiusValues.normal),
                clipBehavior: Clip.hardEdge,
                child: NetworkImageBuilder(
                  imageUrl: '$url$image',
                  preferThumbnail: true,
                  width: context.width,
                  height: 190,
                  fit: BoxFit.cover,
                  placeholderBuilder: (context) => const SizedBox.shrink(),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(top: Spacing.xSmall, right: Spacing.small),
                child: Text(formattedDate, style: theme.labelSmall?.copyWith(color: colorScheme.onPrimary)),
              ),
            ],
          ),
          if (isVideoIcon) const SvgImageFromAsset(SvgIcons.icnPlayFill, height: 40, width: 40),
        ],
      ),
    );
  }
}

class PdfMessageView extends StatelessWidget {
  final String mediaMessage;
  final bool isUser;
  final String formattedDate;

  const PdfMessageView({super.key, required this.mediaMessage, required this.isUser, required this.formattedDate});

  @override
  Widget build(BuildContext context) {
    final theme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Container(
      margin: isUser ? const EdgeInsetsDirectional.only(start: 50) : const EdgeInsetsDirectional.only(end: 50),
      constraints: const BoxConstraints(minHeight: 40),
      padding: PaddingValue.medium,
      decoration: BoxDecoration(color: colorScheme.primary, borderRadius: ShapeBorderRadius.small),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          const SvgImageFromAsset.square(SvgIcons.icnPdf, size: 30),
          const Gap(Spacing.medium),
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Text(
                    mediaMessage.split('/').last,
                    overflow: TextOverflow.ellipsis,
                    maxLines: 3,
                    style: theme.bodySmall?.copyWith(color: context.colorScheme.onPrimary),
                  ),
                ),
                const Gap(Spacing.small),
                Text(formattedDate, style: theme.labelSmall?.copyWith(color: colorScheme.onPrimary)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class PickedDocumentView extends StatelessWidget {
  final dynamic filePath;
  final int index;

  const PickedDocumentView({super.key, this.filePath, required this.index});

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<TicketConversationCubit, TicketConversationState>(
      builder: (context, state) {
        return Stack(
          children: [
            (filePath as String).isImage
                ? Container(
                    width: 80,
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.grey.shade300),
                      image: DecorationImage(image: FileImage(File(filePath as String)), fit: BoxFit.cover),
                      borderRadius: ShapeBorderRadius.small,
                    ),
                  )
                : (filePath as String).isVideo
                ? Container(
                    width: 80,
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
                          SvgIcons.icnPlayFill,
                          color: context.colorScheme.primary,
                          width: 30,
                          height: 30,
                        ),
                        const Gap(Spacing.small),
                        Flexible(child: Text(filePath?.split('/').last as String, overflow: TextOverflow.ellipsis)),
                      ],
                    ),
                  )
                : PickedPdfView(filePath: filePath as String),
            Positioned(
              right: 4,
              top: 4,
              child: InkWell(
                borderRadius: ShapeBorderRadius.normal,
                onTap: () {
                  context.read<TicketConversationCubit>().removeImage(index);
                },
                child: Container(
                  padding: const EdgeInsets.all(2),
                  decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.primary),
                  child: Icon(Icons.clear, size: 16, color: context.colorScheme.onPrimary),
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class PickedPdfView extends StatelessWidget {
  final String? filePath;
  final double? size;

  const PickedPdfView({super.key, this.filePath, this.size});

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    return BlocSelector<TicketConversationCubit, TicketConversationState, String>(
      selector: (state) => state.currentRouteName.toString(),
      builder: (context, state) {
        return Container(
          width: 80,
          padding: PaddingValue.small,
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest,
            border: Border.all(color: context.colorScheme.onPrimary),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              SvgImageFromAsset.square(SvgIcons.icnPdf, size: size ?? 25),
              const Gap(Spacing.xSmall),
              Text(filePath?.split('/').last ?? '', maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        );
      },
    );
  }
}

class DateHeaderView extends StatelessWidget {
  const DateHeaderView({super.key, required this.dateTime});

  final DateTime dateTime;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: Spacing.xSmall, horizontal: Spacing.normal),
        decoration: BoxDecoration(
          color: context.colorScheme.primary.applyOpacity(0.8),
          borderRadius: ShapeBorderRadius.large,
        ),
        margin: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
        child: DefaultTextStyle.merge(
          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: context.colorScheme.onPrimary),
          child: Text(dateTime.isToday ? l10n.today : dateTime.convertUtcToZone(timezone, 'MMMM d, yyyy')),
        ),
      ),
    );
  }
}

class ImageShow extends StatelessWidget {
  final String? imageUrl;
  final bool isImageFromStorage;

  const ImageShow({this.imageUrl, this.isImageFromStorage = false, super.key}) : assert(imageUrl != null);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      extendBody: true,
      appBar: const CustomAppBar(),
      body: Builder(
        builder: (context) {
          return SizedBox.expand(
            child: InteractiveViewer(
              minScale: 0.5,
              maxScale: 4.0,
              child: Builder(
                builder: (context) {
                  if (imageUrl != null) {
                    return Hero(
                      tag: 'image_$imageUrl',
                      child: isImageFromStorage
                          ? Image.file(File(imageUrl ?? ''), fit: BoxFit.contain, height: 100)
                          : NetworkImageBuilder(
                              imageUrl: imageUrl!,
                              fit: BoxFit.contain,
                              height: 100,
                              placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder),
                            ),
                    );
                  }
                  return const SizedBox.shrink();
                },
              ),
            ),
          );
        },
      ),
    );
  }
}

class MessageTextField extends StatelessWidget {
  final TextEditingController messageController;

  const MessageTextField({super.key, required this.messageController});

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<TicketConversationCubit>();
    final l10n = context.localizations;
    return Row(
      children: [
        Expanded(
          child: CommonTextField(
            controller: messageController,
            textInputAction: TextInputAction.done,
            hintText: l10n.typeSomething,
            onTapOutside: (p0) {},
            suffixIcon: IconButton(
              onPressed: () async {
                storagePermission(context, () async {
                  List<dynamic>? files = await pickFiles(
                    context: context,
                    allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'mp4', 'mov', 'mkv'],
                    allowMultiple: true,
                    maxFilesCount: 6,
                    maxFileSizeMb: 30,
                  );
                  if (context.mounted) {
                    cubit.addToFiles(files);
                    FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                  }
                });
              },
              icon: const SvgImageFromAsset.square(SvgIcons.icnAttach, size: 20),
            ),
          ),
        ),
        const Gap(10),
        MouseRegion(
          cursor: SystemMouseCursors.click,
          child: GestureDetector(
            onTap: () =>
                cubit.sendMessage(() => showErrorMessage(context: context, content: l10n.pleaseRetryAfterSomeTime)),
            child: CircleAvatar(
              radius: 26,
              backgroundColor: context.colorScheme.primary,
              child: SvgImageFromAsset.square(SvgIcons.icnSend, size: 22, color: context.colorScheme.onPrimary),
            ),
          ),
        ),
      ],
    );
  }
}

class PdfView extends StatelessWidget {
  const PdfView({super.key, required this.url, this.isPdfFromStorage = false});

  final String url;
  final bool isPdfFromStorage;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const CustomAppBar(),
      body: isPdfFromStorage
          ? const PDF().fromPath(url)
          : const PDF().fromUrl(
              url,
              placeholder: (progress) => Center(child: Text('${progress.toStringAsFixed(0)} %')),
              errorWidget: (dynamic error) => Center(child: Text(error.toString())),
            ),
    );
  }
}

Future<void> onTapFile({
  required String mediaMessage,
  required BuildContext context,
  required String videoBaseUrl,
}) async {
  final Widget page = mediaMessage.isImage
      ? ImageShow(imageUrl: '$videoBaseUrl$mediaMessage')
      : mediaMessage.isVideo
      ? ImageVideoCarouselView(
          carouselList: [mediaMessage],
          isCarousel: true,
          videoBaseUrl: videoBaseUrl,
          height: context.height,
          initializeOnTap: false,
          showController: false,
        )
      : PdfView(url: '$videoBaseUrl$mediaMessage');
  if (context.mounted) {
    context.navigator.push(MaterialPageRoute<void>(builder: (_) => page));
  }
}
